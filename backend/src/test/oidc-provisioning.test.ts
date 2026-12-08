import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';
import { PGliteDatabase } from './pglite.database.js';
import { runMigrations } from '../db/migrate.js';
import { buildTestApp } from './app.factory.js';
import { OidcTokenVerifier } from '../auth/oidc-verifier.js';

const ISSUER = 'https://issuer.test';
const AUDIENCE = 'riderjourney-android';

let db: PGliteDatabase;
let app: INestApplication;
let server: unknown;
const api = () => request(server as Parameters<typeof request>[0]);

// Local keypair + JWKS stub; the app runs AUTH_MODE=oidc against this verifier.
async function makeVerifier() {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk: JWK = { ...(await exportJWK(publicKey)), kid: 'k', alg: 'RS256', use: 'sig' };
  const verifier = new OidcTokenVerifier({ issuer: ISSUER, audience: AUDIENCE, jwks: createLocalJWKSet({ keys: [jwk] }) });
  const sign = async (opts: { sub: string; email: string; emailVerified?: boolean; name?: string }) => {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({ email: opts.email, email_verified: opts.emailVerified ?? true, name: opts.name ?? 'Rider' })
      .setProtectedHeader({ alg: 'RS256', kid: 'k' })
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setSubject(opts.sub)
      .setIssuedAt(now)
      .setExpirationTime(now + 300)
      .sign(privateKey);
  };
  return { verifier, sign };
}

let sign!: Awaited<ReturnType<typeof makeVerifier>>['sign'];

before(async () => {
  process.env.NODE_ENV = 'test';
  process.env.AUTH_MODE = 'oidc';
  process.env.OIDC_ISSUER = ISSUER;
  process.env.OIDC_AUDIENCE = AUDIENCE;
  process.env.OIDC_JWKS_URL = 'https://issuer.test/jwks';
  db = await PGliteDatabase.create();
  await runMigrations(db);
  const made = await makeVerifier();
  sign = made.sign;
  const built = await buildTestApp(db, undefined, undefined, { oidcVerifier: made.verifier });
  app = built.app;
  server = app.getHttpServer();
});

after(async () => {
  await app.close();
  await db.close();
});

test('a verified provider token provisions a user, once', async () => {
  const token = await sign({ sub: 'firebase-uid-A', email: 'a@example.com' });
  const first = await api().get('/v1/me').set('Authorization', `Bearer ${token}`);
  assert.equal(first.status, 200, JSON.stringify(first.body));
  const second = await api().get('/v1/me').set('Authorization', `Bearer ${token}`);
  assert.equal(second.status, 200);
  assert.equal(second.body.id, first.body.id, 'same subject must resolve to one account');
});

test('a local-style token is rejected in oidc mode', async () => {
  const register = await api().post('/v1/auth/register').send({
    email: 'local@example.com', username: 'local_rider', displayName: 'Local', password: 'correct-horse-battery',
  });
  assert.equal(register.status, 201, JSON.stringify(register.body));
  const localToken = register.body.accessToken as string;
  const rejected = await api().get('/v1/me').set('Authorization', `Bearer ${localToken}`);
  assert.equal(rejected.status, 401, JSON.stringify(rejected.body));
});

test('an unverified provider email never takes over an existing account', async () => {
  // Pre-existing local account with a verified email.
  await db.query(
    `INSERT INTO users (id, email, username, display_name, email_verified, status)
     VALUES ('0192f3a0-0000-7000-8000-0000000000aa', 'taken@example.com', 'taken_rider', 'Taken', true, 'active')`,
  );
  const token = await sign({ sub: 'firebase-uid-B', email: 'taken@example.com', emailVerified: false });
  const response = await api().get('/v1/me').set('Authorization', `Bearer ${token}`);
  assert.equal(response.status, 409, JSON.stringify(response.body));
  const linked = await db.query<{ id: string }>('SELECT id FROM users WHERE auth_uid = $1', ['firebase-uid-B']);
  assert.equal(linked.length, 0, 'unverified email must not link to the existing account');
});
