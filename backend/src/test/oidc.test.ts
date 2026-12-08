import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';
import { OidcTokenVerifier } from '../auth/oidc-verifier.js';

const ISSUER = 'https://issuer.test';
const AUDIENCE = 'riderjourney-android';

type PrivateKey = Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];

// A local keypair + JWKS stub: no network, no provider contract (D-041).
async function fixture() {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk: JWK = { ...(await exportJWK(publicKey)), kid: 'test-key', alg: 'RS256', use: 'sig' };
  const jwks = createLocalJWKSet({ keys: [jwk] });
  return { privateKey, jwks };
}

function signer(privateKey: PrivateKey) {
  return async (opts: { issuer?: string; audience?: string; sub?: string; expSeconds?: number } = {}) => {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({ email: 'rider@example.com' })
      .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
      .setIssuer(opts.issuer ?? ISSUER)
      .setAudience(opts.audience ?? AUDIENCE)
      .setSubject(opts.sub ?? 'firebase-uid-123')
      .setIssuedAt(now)
      .setExpirationTime(now + (opts.expSeconds ?? 300))
      .sign(privateKey);
  };
}

test('accepts a token signed by the configured JWKS and returns the subject', async () => {
  const { privateKey, jwks } = await fixture();
  const verifier = new OidcTokenVerifier({ issuer: ISSUER, audience: AUDIENCE, jwks });
  const identity = await verifier.verify(await signer(privateKey)());
  assert.equal(identity.subject, 'firebase-uid-123');
  assert.equal(identity.email, 'rider@example.com');
});

test('rejects a wrong issuer', async () => {
  const { privateKey, jwks } = await fixture();
  const verifier = new OidcTokenVerifier({ issuer: ISSUER, audience: AUDIENCE, jwks });
  const token = await signer(privateKey)({ issuer: 'https://evil.test' });
  await assert.rejects(() => verifier.verify(token));
});

test('rejects a wrong audience', async () => {
  const { privateKey, jwks } = await fixture();
  const verifier = new OidcTokenVerifier({ issuer: ISSUER, audience: AUDIENCE, jwks });
  const token = await signer(privateKey)({ audience: 'someone-else' });
  await assert.rejects(() => verifier.verify(token));
});

test('rejects an expired token', async () => {
  const { privateKey, jwks } = await fixture();
  const verifier = new OidcTokenVerifier({ issuer: ISSUER, audience: AUDIENCE, jwks });
  const token = await signer(privateKey)({ expSeconds: -60 });
  await assert.rejects(() => verifier.verify(token));
});

test('rejects a token signed by a key not in the JWKS', async () => {
  const { jwks } = await fixture();
  const attacker = await generateKeyPair('RS256');
  const verifier = new OidcTokenVerifier({ issuer: ISSUER, audience: AUDIENCE, jwks });
  const token = await signer(attacker.privateKey)();
  await assert.rejects(() => verifier.verify(token));
});
