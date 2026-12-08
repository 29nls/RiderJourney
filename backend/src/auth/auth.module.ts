import { Module } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/env.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthGuard } from './auth.guard.js';
import { TokenService } from './token.service.js';
import { OidcProvisioningService } from './oidc-provisioning.service.js';
import { OIDC_VERIFIER, OidcTokenVerifier, remoteJwks } from './oidc-verifier.js';

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    TokenService,
    AuthGuard,
    OidcProvisioningService,
    {
      provide: OIDC_VERIFIER,
      inject: [APP_CONFIG],
      // Built only for AUTH_MODE=oidc so local/dev never constructs a remote set.
      useFactory: (config: AppConfig): OidcTokenVerifier | null =>
        config.authMode === 'oidc'
          ? new OidcTokenVerifier({
              issuer: config.oidcIssuer,
              audience: config.oidcAudience,
              jwks: remoteJwks(config.oidcJwksUrl),
            })
          : null,
    },
  ],
  exports: [AuthService, TokenService, AuthGuard, OidcProvisioningService, OIDC_VERIFIER],
})
export class AuthModule {}
