import { ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { v7 as uuidv7 } from 'uuid';
import { DATABASE, type Database } from '../db/database.js';
import { APP_CONFIG, type AppConfig } from '../config/env.js';
import type { UserRow } from './auth.types.js';
import type { OidcIdentity } from './oidc-verifier.js';

/**
 * First-login provisioning for OIDC (D-046). Resolves a verified provider
 * identity to a local user, creating one on first sight. The key is
 * (auth_issuer, auth_uid): a subject is only unique within its issuer, so the
 * pair is what makes the mapping survive an IdP swap.
 */
@Injectable()
export class OidcProvisioningService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(DATABASE) private readonly db: Database,
  ) {}

  async resolve(identity: OidcIdentity, issuer: string): Promise<UserRow> {
    const existing = await this.byIdentity(issuer, identity.subject);
    if (existing) return existing;

    if (!identity.email) {
      throw new UnauthorizedException({
        code: 'OIDC_EMAIL_REQUIRED',
        title: 'Email tidak tersedia',
        detail: 'Token OIDC harus menyertakan email untuk membuat akun.',
      });
    }
    const email = identity.email.trim().toLowerCase();

    // Link to an existing account only when the provider says the email is
    // verified. An unverified email must never take over another account.
    if (identity.emailVerified) {
      const linked = await this.db.query<UserRow>(
        `UPDATE users SET auth_issuer = $1, auth_uid = $2, updated_at = now()
         WHERE lower(email) = $3 AND email_verified = true AND auth_uid IS NULL
         RETURNING *`,
        [issuer, identity.subject, email],
      );
      if (linked[0]) return linked[0];
    } else {
      const clash = await this.db.query<{ id: string }>(
        'SELECT id FROM users WHERE lower(email) = $1 LIMIT 1',
        [email],
      );
      if (clash[0]) {
        throw new ConflictException({
          code: 'ACCOUNT_EXISTS_UNVERIFIED',
          title: 'Akun sudah ada',
          detail: 'Email sudah terdaftar. Masuk lewat cara lain atau verifikasi email Anda.',
        });
      }
    }

    return this.create(identity, issuer, email);
  }

  private async byIdentity(issuer: string, subject: string): Promise<UserRow | undefined> {
    const rows = await this.db.query<UserRow>(
      'SELECT * FROM users WHERE auth_issuer = $1 AND auth_uid = $2',
      [issuer, subject],
    );
    return rows[0];
  }

  private async create(identity: OidcIdentity, issuer: string, email: string): Promise<UserRow> {
    const id = uuidv7();
    const username = await this.uniqueUsername(email);
    const displayName = identity.name?.trim() || username;
    // ON CONFLICT on the identity key makes two concurrent first-logins settle
    // on one row instead of racing two inserts.
    const inserted = await this.db.query<UserRow>(
      `INSERT INTO users (id, email, username, display_name, auth_issuer, auth_uid, email_verified, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'active')
       ON CONFLICT (auth_issuer, auth_uid) WHERE auth_uid IS NOT NULL DO UPDATE SET updated_at = now()
       RETURNING *`,
      [id, email, username, displayName, issuer, identity.subject, identity.emailVerified],
    );
    const user = inserted[0];
    if (user) {
      await this.db.query('INSERT INTO user_settings (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [user.id]);
      return user;
    }
    // The DO UPDATE branch wouldn't be empty; a miss means an email/username
    // unique violation raced in, so re-read by identity.
    const again = await this.byIdentity(issuer, identity.subject);
    if (again) return again;
    throw new ConflictException({ code: 'ACCOUNT_CREATE_CONFLICT', title: 'Akun gagal dibuat', detail: 'Coba lagi.' });
  }

  private async uniqueUsername(email: string): Promise<string> {
    const base = email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24) || 'rider';
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const candidate = attempt === 0 ? base : `${base}_${Math.random().toString(36).slice(2, 6)}`;
      const taken = await this.db.query<{ id: string }>(
        'SELECT id FROM users WHERE lower(username) = lower($1) LIMIT 1',
        [candidate],
      );
      if (!taken[0]) return candidate;
    }
    return `${base}_${uuidv7().slice(0, 8)}`;
  }
}
