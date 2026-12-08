import { UnauthorizedException } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';

export type OidcIdentity = { subject: string; email?: string; name?: string; emailVerified: boolean };

export type OidcVerifierOptions = {
  issuer: string;
  audience: string;
  jwks: JWTVerifyGetKey;
  algorithms?: string[];
};

// Asymmetric algorithms only. HS* is excluded so a leaked shared secret can
// never be used to mint a token this verifier would accept.
const DEFAULT_ALGORITHMS = ['RS256', 'RS384', 'RS512', 'ES256', 'ES384'];

export const OIDC_VERIFIER = Symbol('OIDC_VERIFIER');

/**
 * Generic OIDC token verifier: issuer, audience, and the JWKS key set all come
 * from config, so switching identity providers is a config change (D-006/D-041).
 * Firebase Auth is the initial provider; nothing here is Firebase-specific.
 */
export class OidcTokenVerifier {
  readonly name = 'oidc';

  constructor(private readonly opts: OidcVerifierOptions) {}

  async verify(token: string): Promise<OidcIdentity> {
    try {
      const { payload } = await jwtVerify(token, this.opts.jwks, {
        issuer: this.opts.issuer,
        audience: this.opts.audience,
        algorithms: this.opts.algorithms ?? DEFAULT_ALGORITHMS,
      });
      if (!payload.sub) throw new Error('missing subject');
      const email = typeof payload.email === 'string' ? payload.email : undefined;
      const name = typeof payload.name === 'string' ? payload.name : undefined;
      return {
        subject: payload.sub,
        emailVerified: payload.email_verified === true,
        ...(email ? { email } : {}),
        ...(name ? { name } : {}),
      };
    } catch {
      throw new UnauthorizedException({
        code: 'UNAUTHENTICATED',
        title: 'Sesi tidak valid',
        detail: 'Token OIDC tidak valid atau kedaluwarsa.',
      });
    }
  }
}

/** Builds the runtime key set from the configured JWKS URL. */
export function remoteJwks(url: string): JWTVerifyGetKey {
  return createRemoteJWKSet(new URL(url));
}
