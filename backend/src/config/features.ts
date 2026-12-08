/**
 * Boot-time feature switches (D-044).
 *
 * A module whose flag is off is NOT mounted (see AppModule.register), so every
 * route it would expose returns the router-level 404 instead of ever running
 * handler code. This is stronger than a per-handler check, which is easy to
 * miss on a new route.
 */
export type FeatureFlags = {
  feed: boolean;
  communities: boolean;
  posts: boolean;
  rewards: boolean;
  billing: boolean;
  voice: boolean;
};

export function loadFeatureFlags(env: NodeJS.ProcessEnv = process.env): FeatureFlags {
  const on = (value: string | undefined): boolean => value === 'true' || value === '1';
  return {
    feed: on(env.FEATURE_FEED),
    communities: on(env.FEATURE_COMMUNITIES),
    posts: on(env.FEATURE_POSTS),
    // Client v1 does not read rewards; off unless explicitly switched on.
    rewards: on(env.FEATURE_REWARDS),
    // Billing already has deployment switches; reuse them so there is one source
    // of truth for "is the billing surface live".
    billing: on(env.BILLING_ENABLED) || on(env.PAID_FEATURES_ENABLED),
    // Voice intercom (LiveKit). Off unless explicitly switched on.
    voice: on(env.FEATURE_VOICE),
  };
}
