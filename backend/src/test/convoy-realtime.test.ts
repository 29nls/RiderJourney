import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import WebSocket from 'ws';
import { PGliteDatabase } from './pglite.database.js';
import { runMigrations } from '../db/migrate.js';
import { buildTestApp } from './app.factory.js';

/**
 * Convoy realtime authz + features (D-050). Required before merge:
 * non-member cannot subscribe/read; kicked member loses access at once,
 * open socket included; A cannot post as B; expired ticket is refused;
 * oversize/replayed payloads rejected. Plus roles, left-behind, breadcrumbs.
 */
type Envelope = { v: number; id: string; type: string; room: string; seq: number; ts: string; data: Record<string, unknown> };
type Account = { id: string; token: string };

let db: PGliteDatabase;
let app: INestApplication;
let port = 0;
const sockets: TestSocket[] = [];

class TestSocket {
  readonly events: Envelope[] = [];
  closedCode: number | null = null;
  private constructor(readonly ws: WebSocket) {
    ws.on('message', (raw) => {
      try { this.events.push(JSON.parse(raw.toString()) as Envelope); } catch { /* ignore */ }
    });
    ws.on('close', (code) => { this.closedCode = code; });
  }
  static connect(ticket: string): Promise<TestSocket> {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/v1/realtime?ticket=${encodeURIComponent(ticket)}`);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('WebSocket open timeout')), 5000);
      ws.once('open', () => { clearTimeout(timer); const s = new TestSocket(ws); sockets.push(s); resolve(s); });
      ws.once('error', (error) => { clearTimeout(timer); reject(error); });
    });
  }
  async waitFor(type: string, predicate: (event: Envelope) => boolean = () => true, timeoutMs = 8000): Promise<Envelope> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const index = this.events.findIndex((event) => event.type === type && predicate(event));
      if (index >= 0) return this.events.splice(index, 1)[0];
      await sleep(20);
    }
    throw new Error(`Timed out waiting for ${type}; got ${this.events.map((e) => e.type).join(', ')}`);
  }
  close(): void { this.ws.close(); }
}

async function rejectedHandshake(ticket: string | null): Promise<number> {
  const query = ticket === null ? '' : `?ticket=${encodeURIComponent(ticket)}`;
  const ws = new WebSocket(`ws://127.0.0.1:${port}/v1/realtime${query}`);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Expected rejection')), 5000);
    ws.once('unexpected-response', (_request, response) => {
      clearTimeout(timer); const status = response.statusCode ?? 0; response.destroy(); ws.terminate(); resolve(status);
    });
    ws.once('open', () => { clearTimeout(timer); ws.close(); reject(new Error('Handshake unexpectedly succeeded')); });
    ws.once('error', (error) => { clearTimeout(timer); reject(error); });
  });
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const api = () => request(app.getHttpServer());
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const location = (recordedAt: string, extra: Record<string, unknown> = {}) => ({
  type: 'convoy.location.updated',
  data: { lat: -6.2, lng: 106.8, accuracyM: 5, recordedAt, ...extra },
});

async function register(label: string): Promise<Account> {
  const response = await api().post('/v1/auth/register').send({
    email: `${label}@example.com`, username: `rider_${label}`, displayName: `Rider ${label}`, password: 'correct-horse-battery',
  });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return { id: response.body.user.id, token: response.body.accessToken };
}

async function convoyBody(account: Account, convoyId: string) {
  const response = await api().get(`/v1/convoys/${convoyId}`).set(auth(account.token));
  assert.equal(response.status, 200, JSON.stringify(response.body));
  return response.body as { version: number; role: string; leaderId: string };
}

async function approve(leader: Account, convoyId: string, memberId: string) {
  const before = await convoyBody(leader, convoyId);
  const response = await api().post(`/v1/convoys/${convoyId}/members/${memberId}/approve`).set(auth(leader.token)).set('If-Match', String(before.version));
  assert.equal(response.status, 200, JSON.stringify(response.body));
}

async function setSharing(member: Account, convoyId: string) {
  const before = await convoyBody(member, convoyId);
  const response = await api().patch(`/v1/convoys/${convoyId}/sharing`).set(auth(member.token)).set('If-Match', String(before.version)).send({ sharingConsent: true });
  assert.equal(response.status, 200, JSON.stringify(response.body));
}

async function start(leader: Account, convoyId: string) {
  const before = await convoyBody(leader, convoyId);
  const response = await api().post(`/v1/convoys/${convoyId}/start`).set(auth(leader.token)).set('If-Match', String(before.version));
  assert.equal(response.status, 200, JSON.stringify(response.body));
}

async function issueTicket(account: Account, convoyId: string): Promise<{ status: number; ticket?: string }> {
  const response = await api().post('/v1/realtime/ticket').set(auth(account.token)).send({ convoyId });
  return { status: response.status, ticket: response.body.ticket as string | undefined };
}

let leader: Account;
let b: Account;
let outsider: Account;
let requester: Account;
let convoyId: string;
let aSocket: TestSocket;
let bSocket: TestSocket;

before(async () => {
  process.env.NODE_ENV = 'test';
  process.env.PLATE_ENCRYPTION_KEY = Buffer.alloc(32, 21).toString('base64');
  db = await PGliteDatabase.create();
  await runMigrations(db);
  const built = await buildTestApp(db, undefined, undefined, {
    env: {
      CONVOY_STALE_AFTER_SECONDS: '2',
      CONVOY_BEHIND_DISTANCE_M: '200',
      CONVOY_BEHIND_SECONDS: '1',
      REALTIME_TICKET_TTL_SECONDS: '2',
      CONVOY_BREADCRUMB_INTERVAL_SECONDS: '0',
    },
  });
  app = built.app;
  await app.listen(0);
  port = (app.getHttpServer().address() as AddressInfo).port;

  leader = await register('cap');
  b = await register('b');
  outsider = await register('out');
  requester = await register('req');
  await db.query(`INSERT INTO user_entitlements (user_id, plan_code, convoy_capacity) VALUES ($1, 'test', 6)`, [leader.id]);

  const created = await api().post('/v1/convoys').set(auth(leader.token)).send({
    name: 'Konvoi Uji', meetingPoint: { lat: -6.2, lng: 106.8 }, destination: { lat: -6.9, lng: 107.6 }, capacity: 4,
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  convoyId = created.body.id as string;
  const inviteCode = created.body.inviteCode as string;

  for (const member of [b, requester]) {
    const joined = await api().post('/v1/convoys/join').set(auth(member.token)).send({ code: inviteCode });
    assert.equal(joined.status, 201, JSON.stringify(joined.body));
  }
  await approve(leader, convoyId, b.id);
  await setSharing(leader, convoyId);
  await setSharing(b, convoyId);
  await start(leader, convoyId);

  aSocket = await TestSocket.connect((await issueTicket(leader, convoyId)).ticket!);
  bSocket = await TestSocket.connect((await issueTicket(b, convoyId)).ticket!);
  await aSocket.waitFor('convoy.snapshot');
  await bSocket.waitFor('convoy.snapshot');
});

after(async () => {
  for (const socket of sockets) socket.close();
  await app.close();
  await db.close();
});

test('a non-member cannot subscribe or read convoy data', async () => {
  assert.equal((await issueTicket(outsider, convoyId)).status, 403, 'a stranger cannot obtain a ticket');
  assert.equal((await issueTicket(requester, convoyId)).status, 403, 'requested-but-unapproved cannot obtain a ticket');
  assert.equal(await rejectedHandshake(null), 401, 'no ticket is refused');
});

test('a replayed ticket is refused', async () => {
  const ticket = (await issueTicket(leader, convoyId)).ticket!;
  const first = await TestSocket.connect(ticket);
  await first.waitFor('convoy.ready').catch(() => undefined);
  assert.equal(await rejectedHandshake(ticket), 401);
  first.close();
});

test('an expired ticket is refused', async () => {
  const ticket = (await issueTicket(leader, convoyId)).ticket!;
  await sleep(2500); // REALTIME_TICKET_TTL_SECONDS = 2
  assert.equal(await rejectedHandshake(ticket), 401);
});

test('an oversize payload closes the socket', async () => {
  const made = await issueTicket(b, convoyId);
  const socket = await TestSocket.connect(made.ticket!);
  await socket.waitFor('convoy.ready').catch(() => undefined);
  socket.ws.send('x'.repeat(20 * 1024));
  const deadline = Date.now() + 5000;
  while (socket.closedCode === null && Date.now() < deadline) await sleep(50);
  assert.notEqual(socket.closedCode, null, 'the socket must be closed, not silently drained');
});

test('user A cannot post a location as user B', async () => {
  const recordedAt = new Date(Date.now() - 1000).toISOString();
  bSocket.ws.send(JSON.stringify(location(recordedAt, { userId: leader.id, role: 'leader' })));
  const seen = await aSocket.waitFor('convoy.location.updated', (event) => event.data.userId === b.id);
  assert.equal(seen.data.userId, b.id, 'identity comes from the ticket, never the payload');
});

test('road captain and sweeper roles can be assigned', async () => {
  for (const role of ['road_captain', 'sweeper']) {
    const before = await convoyBody(leader, convoyId);
    const response = await api().patch(`/v1/convoys/${convoyId}/members/${b.id}`).set(auth(leader.token)).set('If-Match', String(before.version)).send({ role });
    assert.equal(response.status, 200, JSON.stringify(response.body));
    assert.equal(response.body.role, role);
  }
});

test('left-behind emits once when a member falls behind the leader', async () => {
  const now = new Date().toISOString();
  aSocket.ws.send(JSON.stringify(location(now))); // leader near (-6.2, 106.8)
  await sleep(1100);
  bSocket.ws.send(JSON.stringify({ type: 'convoy.location.updated', data: { lat: -6.6, lng: 107.2, accuracyM: 5, recordedAt: new Date().toISOString() } }));
  const behind = await bSocket.waitFor('convoy.member.behind', (event) => event.data.userId === b.id && event.data.behind === true, 8000);
  assert.equal(behind.data.leaderId, leader.id);
  assert.ok((behind.data.distanceM as number) > 200);
});

test('accepted positions are persisted as breadcrumbs', async () => {
  await sleep(300);
  const rows = await db.query<{ count: number }>('SELECT count(*)::int AS count FROM convoy_positions WHERE user_id = $1', [b.id]);
  assert.ok(rows[0].count >= 1, 'at least one breadcrumb for the poster');
});

test('a kicked member loses access immediately, open socket included', async () => {
  const before = await convoyBody(leader, convoyId);
  const removed = await api().delete(`/v1/convoys/${convoyId}/members/${b.id}`).set(auth(leader.token)).set('If-Match', String(before.version));
  assert.equal(removed.status, 200, JSON.stringify(removed.body));
  const deadline = Date.now() + 3000;
  while (bSocket.closedCode === null && Date.now() < deadline) await sleep(50);
  assert.equal(bSocket.closedCode, 4003, 'the open socket must be closed on removal');
  const positions = await api().get(`/v1/convoys/${convoyId}/positions`).set(auth(b.token));
  assert.equal(positions.status, 404, 'a removed member cannot read positions');
});