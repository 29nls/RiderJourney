import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { PGliteDatabase } from './pglite.database.js';
import { runMigrations } from '../db/migrate.js';
import { buildTestApp } from './app.factory.js';

/**
 * D-044 enforcement: a module whose flag is off must not be mounted, so its
 * routes return the router-level 404. This is the difference between a flag
 * being advertised and it being enforced.
 */
let db: PGliteDatabase;
const api = (app: INestApplication) => request(app.getHttpServer() as Parameters<typeof request>[0]);

// Each probe is a route owned by a gated module, called without a token.
const PROBES: Array<{ name: string; flags: string[]; probe: (a: ReturnType<typeof api>) => request.Test }> = [
  { name: 'feed(social)', flags: ['FEATURE_FEED'], probe: (a) => a.get('/v1/me/rider-profile') },
  { name: 'posts', flags: ['FEATURE_POSTS'], probe: (a) => a.get('/v1/feed') },
  { name: 'communities', flags: ['FEATURE_COMMUNITIES'], probe: (a) => a.post('/v1/communities').send({}) },
  { name: 'rewards', flags: ['FEATURE_REWARDS'], probe: (a) => a.get('/v1/me/points') },
  { name: 'billing', flags: ['BILLING_ENABLED'], probe: (a) => a.get('/v1/subscription') },
  { name: 'voice', flags: ['FEATURE_VOICE'], probe: (a) => a.post('/v1/convoys/0192f3a0-0000-7000-8000-000000000000/voice/token').send({}) },
];

before(async () => {
  process.env.NODE_ENV = 'test';
  db = await PGliteDatabase.create();
  await runMigrations(db);
});

after(async () => {
  await db.close();
});

const OFF = { feed: false, communities: false, posts: false, rewards: false, billing: false, voice: false } as const;
const ON = { feed: true, communities: true, posts: true, rewards: true, billing: true, voice: true } as const;

test('gated modules return 404 when their flag is off', async () => {
  const { app } = await buildTestApp(db, undefined, undefined, { features: { ...OFF } });
  for (const item of PROBES) {
    const response = await item.probe(api(app));
    assert.equal(response.status, 404, `${item.name} should be unmounted (got ${response.status})`);
  }
  await app.close();
});

test('gated modules are reachable once their flag is on', async () => {
  const { app } = await buildTestApp(db, undefined, undefined, { features: { ...ON } });
  for (const item of PROBES) {
    const response = await item.probe(api(app));
    // Mounted but unauthenticated: a 401 (or a domain 4xx), never a router 404.
    assert.notEqual(response.status, 404, `${item.name} should be mounted`);
  }
  await app.close();
});
