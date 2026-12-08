-- OIDC identity mapping (D-006/D-041/D-046).
-- A provider subject (JWT "sub") is only unique within one issuer, so the
-- mapping is the pair (auth_issuer, auth_uid); keying on auth_uid alone breaks
-- the moment the IdP changes. Both nullable so local accounts are untouched.
ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_uid text NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_issuer text NULL;
-- Partial index: local accounts have NULL auth_uid and must not collide.
CREATE UNIQUE INDEX IF NOT EXISTS users_auth_identity_unique
  ON users (auth_issuer, auth_uid) WHERE auth_uid IS NOT NULL;
