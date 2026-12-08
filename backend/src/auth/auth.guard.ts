import { CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { APP_CONFIG, type AppConfig } from '../config/env.js';
import { DATABASE, type Database } from '../db/database.js';
import { TokenService } from './token.service.js';
import { OidcProvisioningService } from './oidc-provisioning.service.js';
import { OIDC_VERIFIER, type OidcTokenVerifier } from './oidc-verifier.js';
import type { UserRow } from './auth.types.js';

export type AuthenticatedRequest = Request & { user: UserRow; requestId?: string };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly tokens: TokenService,
    @Inject(DATABASE) private readonly db: Database,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(OIDC_VERIFIER) private readonly oidcVerifier: OidcTokenVerifier | null,
    private readonly provisioning: OidcProvisioningService,
  ) {}

  /** Resolves the local user for a bearer token, per the configured mode. */
  private async resolveUser(token: string): Promise<UserRow | undefined> {
    if (this.config.authMode === 'oidc') {
      if (!this.oidcVerifier) return undefined;
      const identity = await this.oidcVerifier.verify(token);
      return this.provisioning.resolve(identity, this.config.oidcIssuer);
    }
    const userId = await this.tokens.verifyAccess(token);
    const rows = await this.db.query<UserRow>('SELECT * FROM users WHERE id = $1', [userId]);
    return rows[0];
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.header('authorization');
    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedException({ code: 'UNAUTHENTICATED', title: 'Autentikasi diperlukan', detail: 'Token akses tidak ditemukan.' });
    }
    const user = await this.resolveUser(header.slice(7));
    if (!user) {
      throw new UnauthorizedException({ code: 'UNAUTHENTICATED', title: 'Sesi tidak valid', detail: 'Akun tidak ditemukan.' });
    }
    if (user.status !== 'active') {
      throw new ForbiddenException({ code: 'ACCOUNT_UNAVAILABLE', title: 'Akun tidak tersedia', detail: 'Akun sedang dibatasi.' });
    }
    request.user = user;
    return true;
  }
}
