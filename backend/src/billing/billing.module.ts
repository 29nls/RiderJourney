import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { EntitlementsModule } from '../entitlements/entitlements.module.js';
import { BillingController, BillingWebhookController } from './billing.controller.js';
import { BillingService } from './billing.service.js';
import { GooglePlayVerifier } from './google-play.verifier.js';
import { PURCHASE_VERIFIER } from './billing.types.js';

/**
 * Billing providers with no controllers. Always-mounted modules (admin) import
 * this, so granting/reading entitlements works while the public billing HTTP
 * surface stays unmounted when the billing flag is off (D-044).
 */
@Module({
  imports: [AuthModule, EntitlementsModule],
  providers: [
    BillingService,
    GooglePlayVerifier,
    { provide: PURCHASE_VERIFIER, useExisting: GooglePlayVerifier },
  ],
  exports: [BillingService, PURCHASE_VERIFIER],
})
export class BillingProvidersModule {}

/**
 * The public billing HTTP surface. Imported by AppModule only when the billing
 * flag is on, so turning it off means its routes 404 rather than merely being
 * checked handler-by-handler.
 */
@Module({
  // AuthModule is needed here so the controller-level AuthGuard can resolve its
  // own dependencies (TokenService, OIDC verifier, provisioning).
  imports: [AuthModule, BillingProvidersModule],
  controllers: [BillingController, BillingWebhookController],
})
export class BillingModule {}
