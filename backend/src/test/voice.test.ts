import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { PGliteDatabase } from './pglite.database.js';
import { runMigrations } from '../db/migrate.js';
import { buildTestApp } from './app.factory.js';
import type { VoiceRoomAdmin } from '../voice/livekit-admin.js';

/**
 * Voice intercom backend (D-051). LiveKit is not run here: the room admin is a
 * fake, so cap, removal, and room-close are asserted without a server. The
 * Twirp client itself is NOT exercised (no LiveKit in this environment).
 */
type Account = { id: string; token: string };

class FakeAdmin implements VoiceRoomAdmin {
  count = 0;
  readonly removed: string[] = [];
  readonly deleted: string[] = [];
  async participantCount(): Promise<number> { return this.count; }
  async removeParticipant(_room: string, identity: string): Promise<void> { this.removed.push(identity); }
  async deleteRoom(room: string): Promise<void> { this.deleted.push(room); }
}

let db: PGliteDatabase;
let app: INestApplication;
let admin: FakeAdmin;
const api = () => request(app.getHttpServer());
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

function decode(token: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
}

async function register(label: string): Promise<Account> {
  const response = await api().post('/v1/auth/register').send({
    email: `${label}@example.com`, username: `rider_${label}`, displayName: `Rider ${label}`, password: 'correct-horse-battery',
  });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return { id: response.body.user.id, token: response.body.accessToken };
}

async function convoy(token: string, id: string) {
  const response = await api().get(`/v1/convoys/${id}`).set(auth(token));
  assert.equal(response.status, 200, JSON.stringify(response.body));
  return response.body as { version: number };
}

async function voiceToken(account: Account, convoyId: string) {
  return api().post(`/v1/convoys/${convoyId}/voice/token`).set(auth(account.token)).send({});
}

let leader: Account;
let b: Account;
let c: Account;
let outsider: Account;
let requester: Account;
let convoyId: string;

before(async () => {
  process.env.NODE_ENV = 'test';
  process.env.PLATE_ENCRYPTION_KEY = Buffer.alloc(32, 31).toString('base64');
  process.env.LIVEKIT_URL = 'ws://127.0.0.1:7880';
  process.env.LIVEKIT_API_KEY = 'devkey';
  process.env.LIVEKIT_API_SECRET = 'secret';
  process.env.VOICE_TOKEN_TTL_SECONDS = '60';
  process.env.LIVEKIT_MAX_PARTICIPANTS = '1';
  process.env.VOICE_TOKEN_RATE_LIMIT_PER_MINUTE = '2';
  db = await PGliteDatabase.create();
  await runMigrations(db);
  admin = new FakeAdmin();
  const built = await buildTestApp(db, undefined, undefined, {
    features: { feed: false, communities: false, posts: false, rewards: false, billing: false, voice: true },
    livekitAdmin: admin,
  });
  app = built.app;

  leader = await register('vlead');
  b = await register('vb');
  c = await register('vc');
  outsider = await register('vout');
  requester = await register('vreq');
  await db.query(`INSERT INTO user_entitlements (user_id, plan_code, convoy_capacity) VALUES ($1, 'test', 6)`, [leader.id]);

  const created = await api().post('/v1/convoys').set(auth(leader.token)).send({
    name: 'Konvoi Suara', meetingPoint: { lat: -6.2, lng: 106.8 }, destination: { lat: -6.9, lng: 107.6 }, capacity: 4,
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  convoyId = created.body.id as string;
  for (const member of [b, c]) {
    const joined = await api().post('/v1/convoys/join').set(auth(member.token)).send({ code: created.body.inviteCode });
    assert.equal(joined.status, 201, JSON.stringify(joined.body));
    const before = await convoy(leader.token, convoyId);
    const approved = await api().post(`/v1/convoys/${convoyId}/members/${member.id}/approve`).set(auth(leader.token)).set('If-Match', String(before.version));
    assert.equal(approved.status, 200, JSON.stringify(approved.body));
  }
  // A requested-but-unapproved member, to prove it is denied 403 (not a stranger's 404).
  const reqJoin = await api().post('/v1/convoys/join').set(auth(requester.token)).send({ code: created.body.inviteCode });
  assert.equal(reqJoin.status, 201, JSON.stringify(reqJoin.body));
  const before = await convoy(leader.token, convoyId);
  await api().post(`/v1/convoys/${convoyId}/start`).set(auth(leader.token)).set('If-Match', String(before.version));
});

after(async () => {
  await app.close();
  await db.close();
});

test('a non-member cannot mint a voice token', async () => {
  // A total stranger gets 404 (no convoy-existence oracle); a member whose
  // membership is not active gets 403.
  assert.equal((await voiceToken(outsider, convoyId)).status, 404);
  assert.equal((await voiceToken(requester, convoyId)).status, 403);
});

test('token grants are limited and bound to the convoy room and the user', async () => {
  const response = await voiceToken(b, convoyId);
  assert.equal(response.status, 200, JSON.stringify(response.body));
  const payload = decode(response.body.token as string);
  assert.equal(payload.sub, b.id, 'identity is the internal user id');
  assert.equal(payload.iss, 'devkey');
  const video = payload.video as Record<string, unknown>;
  assert.equal(video.room, `convoy-${convoyId}`, 'room derived server-side from the convoy id');
  assert.equal(video.roomJoin, true);
  assert.equal(video.canPublish, true);
  assert.equal(video.canSubscribe, true);
  assert.equal(video.canPublishData, false, 'no data grant');
  assert.equal(video.roomAdmin, undefined, 'no admin grant leaks to a member');
  assert.equal((payload.exp as number) - (payload.iat as number), 60, 'short TTL');
});

test('the participant cap is enforced', async () => {
  admin.count = 1; // LIVEKIT_MAX_PARTICIPANTS = 1
  const response = await voiceToken(b, convoyId);
  assert.equal(response.status, 409, JSON.stringify(response.body));
  assert.equal(response.body.code, 'VOICE_ROOM_FULL');
  admin.count = 0;
});

test('token requests are rate limited per user', async () => {
  assert.equal((await voiceToken(leader, convoyId)).status, 200);
  assert.equal((await voiceToken(leader, convoyId)).status, 200);
  const third = await voiceToken(leader, convoyId);
  assert.equal(third.status, 429, JSON.stringify(third.body));
  assert.equal(third.body.code, 'VOICE_RATE_LIMITED');
});

test('leaving the convoy removes the participant and revokes re-minting', async () => {
  // The voice /leave endpoint only drops the room participant; membership is the
  // convoy's job. Leaving the convoy is what revokes access, and it calls into
  // the voice admin to remove the participant.
  const voiceLeft = await api().post(`/v1/convoys/${convoyId}/voice/leave`).set(auth(b.token)).send({});
  assert.equal(voiceLeft.status, 200, JSON.stringify(voiceLeft.body));
  const left = await api().post(`/v1/convoys/${convoyId}/leave`).set(auth(b.token)).send({});
  assert.equal(left.status, 200, JSON.stringify(left.body));
  assert.ok(admin.removed.includes(b.id), 'convoy leave must remove the voice participant');
  assert.equal((await voiceToken(b, convoyId)).status, 403, 'a member who left cannot mint again');
});

test('a kicked member cannot mint again', async () => {
  const before = await convoy(leader.token, convoyId);
  const removed = await api().delete(`/v1/convoys/${convoyId}/members/${c.id}`).set(auth(leader.token)).set('If-Match', String(before.version));
  assert.equal(removed.status, 200, JSON.stringify(removed.body));
  assert.equal((await voiceToken(c, convoyId)).status, 403);
});

test('ending the convoy closes the room through the server API', async () => {
  const before = await convoy(leader.token, convoyId);
  const done = await api().post(`/v1/convoys/${convoyId}/complete`).set(auth(leader.token)).set('If-Match', String(before.version));
  assert.equal(done.status, 200, JSON.stringify(done.body));
  assert.ok(admin.deleted.includes(`convoy-${convoyId}`), 'the room must be closed on a terminal status');
});