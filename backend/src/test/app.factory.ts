import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../app.module.js';
import { APP_CONFIG, loadConfig, type AppConfig } from '../config/env.js';
import { configureApp } from '../app.setup.js';
import { DATABASE, type Database } from '../db/database.js';
import { OBJECT_STORAGE, type ObjectStorage } from '../media/object-storage.js';
import { testStorage } from './fake-storage.js';
import { PURCHASE_VERIFIER, type PurchaseVerifier } from '../billing/billing.types.js';
import {
  GEOCODING_PROVIDER,
  ROUTING_PROVIDER,
  type GeocodingProvider,
  type PlaceResult,
  type RouteOption,
  type RouteRequest,
  type RoutingProvider,
} from '../providers/types.js';
import { OIDC_VERIFIER, type OidcTokenVerifier } from '../auth/oidc-verifier.js';
import { LIVEKIT_ADMIN, type VoiceRoomAdmin } from '../voice/livekit-admin.js';
import type { FeatureFlags } from '../config/features.js';

export class SwitchableRoutingProvider implements RoutingProvider {
  readonly name = 'test-routing';
  mode: 'ok' | 'empty' | 'error' = 'ok';

  async preview(request: RouteRequest): Promise<RouteOption[]> {
    if (this.mode === 'empty') return [];
    if (this.mode === 'error') {
      const { ProviderFailure } = await import('../providers/types.js');
      throw new ProviderFailure('PROVIDER_UNAVAILABLE', 'Provider uji gagal.');
    }
    const points = [request.origin, ...request.waypoints, request.destination];
    const coordinates = points.map((p) => [p.lng, p.lat]);
    const base = {
      geometry: { type: 'LineString' as const, coordinates },
      provider: this.name,
    };
    return [
      { ...base, distanceM: 120_000, durationS: 7_200 },
      ...(request.alternatives ? [{ ...base, distanceM: 135_000, durationS: 7_800 }] : []),
    ];
  }
}

export class StubGeocodingProvider implements GeocodingProvider {
  readonly name = 'test-geocoding';
  async search(query: string): Promise<PlaceResult[]> {
    if (query === 'kosong') return [];
    return [{ providerRef: 'test/1', name: 'Monas', category: 'monument', location: { lat: -6.1754, lng: 106.8272 } }];
  }
}

export async function buildTestApp(
  db: Database,
  routing = new SwitchableRoutingProvider(),
  geocoding = new StubGeocodingProvider(),
  options: {
    verifier?: PurchaseVerifier;
    env?: Record<string, string>;
    realStorage?: boolean;
    oidcVerifier?: OidcTokenVerifier | null;
    features?: FeatureFlags;
    livekitAdmin?: VoiceRoomAdmin;
  } = {},
): Promise<{ app: INestApplication; config: AppConfig; routing: SwitchableRoutingProvider; storage: ObjectStorage }> {
  // Modules that are off by default in production are on for the suite; tests
  // that assert the off state build with AppModule.register directly.
  process.env.FEATURE_FEED = process.env.FEATURE_FEED ?? 'true';
  process.env.FEATURE_COMMUNITIES = process.env.FEATURE_COMMUNITIES ?? 'true';
  process.env.FEATURE_POSTS = process.env.FEATURE_POSTS ?? 'true';
  process.env.FEATURE_REWARDS = process.env.FEATURE_REWARDS ?? 'true';
  process.env.FEATURE_VOICE = process.env.FEATURE_VOICE ?? 'true';
  // NODE_ENV has no default in loadConfig; a test always runs as 'test'.
  process.env.NODE_ENV = process.env.NODE_ENV ?? 'test';
  process.env.AUTH_JWT_SECRET = process.env.AUTH_JWT_SECRET ?? 'test-secret-with-at-least-32-characters';
  process.env.AUTH_EXPOSE_DEV_TOKENS = 'true';
  process.env.PLATE_ENCRYPTION_KEY = process.env.PLATE_ENCRYPTION_KEY ?? Buffer.alloc(32, 7).toString('base64');
  Object.assign(process.env, options.env ?? {});

  let builder = Test.createTestingModule({
    imports: [options.features ? AppModule.register(options.features) : AppModule.register()],
  })
    .overrideProvider(DATABASE)
    .useValue(db)
    .overrideProvider(ROUTING_PROVIDER)
    .useValue(routing)
    .overrideProvider(GEOCODING_PROVIDER)
    .useValue(geocoding);
  if (options.verifier) {
    builder = builder.overrideProvider(PURCHASE_VERIFIER).useValue(options.verifier);
  }
  if (options.oidcVerifier) {
    builder = builder.overrideProvider(OIDC_VERIFIER).useValue(options.oidcVerifier);
  }
  if (options.livekitAdmin) {
    builder = builder.overrideProvider(LIVEKIT_ADMIN).useValue(options.livekitAdmin);
  }
  // Unit tests get an in-memory double; only the integration suite exercises
  // the real SigV4 client against an S3-compatible server.
  if (!options.realStorage) {
    builder = builder.overrideProvider(OBJECT_STORAGE).useValue(testStorage);
  }
  const moduleRef = await builder.compile();

  const app = moduleRef.createNestApplication();
  const config = app.get<AppConfig>(APP_CONFIG);
  configureApp(app, config);
  await app.init();
  return { app, config, routing, storage: app.get<ObjectStorage>(OBJECT_STORAGE) };
}
