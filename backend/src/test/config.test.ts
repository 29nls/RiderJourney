import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../config/env.js';

const BASE = { AUTH_JWT_SECRET: 'x'.repeat(40) };

test('AUTH_MODE=local is rejected in production (would fail open)', () => {
  assert.throws(
    () => loadConfig({ ...BASE, AUTH_MODE: 'local', NODE_ENV: 'production' }),
    /AUTH_MODE=local is allowed only/,
  );
});

test('empty NODE_ENV is rejected and does not default to development', () => {
  assert.throws(() => loadConfig({ ...BASE, AUTH_MODE: 'local' }), /NODE_ENV must be set/);
});

test('development and test allow local auth', () => {
  assert.equal(loadConfig({ ...BASE, AUTH_MODE: 'local', NODE_ENV: 'development' }).authMode, 'local');
  assert.equal(loadConfig({ ...BASE, NODE_ENV: 'test' }).authMode, 'local');
});

test('AUTH_MODE=oidc requires issuer, JWKS URL, and audience', () => {
  assert.throws(
    () => loadConfig({ ...BASE, AUTH_MODE: 'oidc', NODE_ENV: 'production', REDIS_URL: 'redis://localhost' }),
    /OIDC_ISSUER is required/,
  );
  const cfg = loadConfig({
    ...BASE,
    AUTH_MODE: 'oidc',
    NODE_ENV: 'production',
    REDIS_URL: 'redis://localhost',
    OIDC_ISSUER: 'https://issuer.test',
    OIDC_AUDIENCE: 'riderjourney-android',
    OIDC_JWKS_URL: 'https://issuer.test/jwks',
  });
  assert.equal(cfg.authMode, 'oidc');
  assert.equal(cfg.oidcIssuer, 'https://issuer.test');
});
