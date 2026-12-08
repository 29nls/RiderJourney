import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { PGliteDatabase } from './pglite.database.js';
import { runMigrations } from '../db/migrate.js';
import { buildTestApp } from './app.factory.js';
import { NotificationsService } from '../notifications/notifications.service.js';

/**
 * Trips (private-by-default sharing, waypoints, RDP track) and convoy push
 * notifications (opt-out, no location in payloads).
 */
type Account = { id: string; token: string };

let db: PGliteDatabase;
let app: INestApplication;
const api = () => request(app.getHttpServer());
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

async function register(label: string): Promise<Account> {
  const response = await api().post('/v1/auth/register').send({
    email: `${label}@example.com`, username: `rider_${label}`, displayName: `Rider ${label}`, password: 'correct-horse-battery',
  });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return { id: response.body.user.id, token: response.body.accessToken };
}

before(async () => {
  process.env.NODE_ENV = 'test';
  process.env.PLATE_ENCRYPTION_KEY = Buffer.alloc(32, 41).toString('base64');
  db = await PGliteDatabase.create();
  await runMigrations(db);
  const built = await buildTestApp(db);
  app = built.app;
});

after(async () => {
  await app.close();
  await db.close();
});

test('trips are private by default and sharing is explicit', async () => {
  const owner = await register('town');
  const viewer = await register('tvw');
  const stranger = await register('tst');
  const started = await api().post('/v1/trips').set(auth(owner.token)).send({});
  assert.equal(started.status, 201, JSON.stringify(started.body));
  const tripId = started.body.id as string;

  assert.equal((await api().get(`/v1/trips/${tripId}`).set(auth(viewer.token))).status, 404, 'private by default');

  const shared = await api().patch(`/v1/trips/${tripId}/sharing`).set(auth(owner.token)).send({ visibility: 'shared', sharedWith: [viewer.id] });
  assert.equal(shared.status, 200, JSON.stringify(shared.body));
  assert.equal(shared.body.visibility, 'shared');

  const viewed = await api().get(`/v1/trips/${tripId}`).set(auth(viewer.token));
  assert.equal(viewed.status, 200, JSON.stringify(viewed.body));
  assert.equal(viewed.body.ownedByMe, false);
  assert.equal((await api().get(`/v1/trips/${tripId}/points`).set(auth(viewer.token))).status, 200);
  assert.equal((await api().get(`/v1/trips/${tripId}`).set(auth(stranger.token))).status, 404, 'unlisted viewer denied');
});

test('waypoints keep a note and reject a photo the user does not own', async () => {
  const owner = await register('twp');
  const started = await api().post('/v1/trips').set(auth(owner.token)).send({});
  const tripId = started.body.id as string;

  const ok = await api().post(`/v1/trips/${tripId}/waypoints`).set(auth(owner.token)).send({ seq: 1, note: 'Kopi enak', lat: -6.2, lng: 106.8 });
  assert.equal(ok.status, 201, JSON.stringify(ok.body));
  assert.equal(ok.body.note, 'Kopi enak');

  const foreign = await api().post(`/v1/trips/${tripId}/waypoints`).set(auth(owner.token)).send({ seq: 2, mediaId: randomUUID() });
  assert.equal(foreign.status, 400, JSON.stringify(foreign.body));
  assert.equal(foreign.body.code, 'MEDIA_NOT_ATTACHABLE');

  const listed = await api().get(`/v1/trips/${tripId}/waypoints`).set(auth(owner.token));
  assert.equal(listed.status, 200);
  assert.equal(listed.body.items.length, 1);
});

test('finishing a trip stores a Ramer-Douglas-Peucker simplified track', async () => {
  const owner = await register('trdp');
  const started = await api().post('/v1/trips').set(auth(owner.token)).send({});
  const tripId = started.body.id as string;
  const now = Date.now();
  const points = [0, 0.0001, 0.0002].map((lng, index) => ({
    seq: index, lat: 0, lng, accuracyM: 5, recordedAt: new Date(now - (3 - index) * 10_000).toISOString(),
  }));
  const added = await api().post(`/v1/trips/${tripId}/points`).set(auth(owner.token)).send({ points });
  assert.equal(added.status, 200, JSON.stringify(added.body));
  const finished = await api().post(`/v1/trips/${tripId}/finish`).set(auth(owner.token));
  assert.equal(finished.status, 200, JSON.stringify(finished.body));
  const detail = await api().get(`/v1/trips/${tripId}`).set(auth(owner.token));
  assert.equal(detail.status, 200);
  assert.equal((detail.body.trackSimplified as unknown[]).length, 2, 'collinear points collapse to endpoints');
});

test('convoy start pushes to members with no location in the payload', async () => {
  const leader = await register('tpld');
  const member = await register('tpmb');
  await db.query(`INSERT INTO user_entitlements (user_id, plan_code, convoy_capacity) VALUES ($1, 'test', 6)`, [leader.id]);
  const created = await api().post('/v1/convoys').set(auth(leader.token)).send({
    name: 'Konvoi Push', meetingPoint: { lat: -6.2, lng: 106.8 }, destination: { lat: -6.9, lng: 107.6 }, capacity: 4,
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const convoyId = created.body.id as string;
  const joined = await api().post('/v1/convoys/join').set(auth(member.token)).send({ code: created.body.inviteCode });
  assert.equal(joined.status, 201);
  const current = await api().get(`/v1/convoys/${convoyId}`).set(auth(leader.token));
  await api().post(`/v1/convoys/${convoyId}/members/${member.id}/approve`).set(auth(leader.token)).set('If-Match', String(current.body.version));
  const before = await api().get(`/v1/convoys/${convoyId}`).set(auth(leader.token));
  const started = await api().post(`/v1/convoys/${convoyId}/start`).set(auth(leader.token)).set('If-Match', String(before.body.version));
  assert.equal(started.status, 200, JSON.stringify(started.body));

  const list = await api().get('/v1/notifications').set(auth(member.token));
  assert.equal(list.status, 200, JSON.stringify(list.body));
  const startedNotice = list.body.items.find((item: { kind: string }) => item.kind === 'convoy_started');
  assert.ok(startedNotice, 'member should be notified the convoy started');
  assert.equal('lat' in startedNotice.payload, false);
  assert.equal('lng' in startedNotice.payload, false);
});

test('a user who opted out of convoy push gets no convoy notification', async () => {
  const member = await register('tpop');
  const set = await api().patch('/v1/me/notification-preferences').set(auth(member.token)).send({ convoy: false });
  assert.equal(set.status, 200, JSON.stringify(set.body));
  const notifications = app.get(NotificationsService);
  const created = await notifications.create({
    userId: member.id,
    kind: 'convoy_member_behind',
    threadKey: `convoy:${randomUUID()}:behind:x`,
    sourceUserId: randomUUID(),
    payload: { convoyId: randomUUID(), distanceM: 500 },
  });
  assert.equal(created, null, 'opt-out suppresses convoy notifications');
});