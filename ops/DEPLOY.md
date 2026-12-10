# Deploy backend RiderJourney (production compose)

Production auth is OIDC (D-006/D-041): `NODE_ENV=production` refuses
`AUTH_MODE=local`. Two stacks, same network:

1. Keycloak first (issuer): `cp .env.keycloak.example .env.keycloak` (fill
   secrets), then `docker compose --env-file .env.keycloak -f
   docker-compose.keycloak.yml up -d`.
2. Tunnel (optional, for the public issuer): point `auth.<domain>` at
   `127.0.0.1:8080` (Cloudflare Tunnel hostname), set
   `KC_HOSTNAME_URL=https://auth.<domain>` in `.env.keycloak`, recreate
   Keycloak, then set `OIDC_ISSUER`/`OIDC_JWKS_URL` in `../.env.production`
   to the same public URLs and restart the backend. The issuer string must
   exactly match the `iss` claim Keycloak signs.
3. Backend: steps below.

Prereq: Docker + compose plugin, `openssl`, a host that can reach the internet.

1. Clone / update:
   git clone https://github.com/29nls/RiderJourney.git && cd RiderJourney/ops
   (or `git pull` in an existing checkout)

2. Secrets:
   cp .env.production.example ../.env.production
   # fill in DB password + secrets; keep NODE_ENV=development until OIDC exists

3. Build and bring up datastores. EVERY compose command needs the env file, or
   the required-variable interpolation fails (${POSTGRES_USER} etc. live there):
   docker compose --env-file ../.env.production -f docker-compose.prod.yml build
   docker compose --env-file ../.env.production -f docker-compose.prod.yml up -d postgres redis

4. Migrations (run once per release):
   docker compose --env-file ../.env.production -f docker-compose.prod.yml run --rm -T backend node dist/db/migrate-cli.js up

5. Backend:
   docker compose --env-file ../.env.production -f docker-compose.prod.yml up -d backend
   docker compose --env-file ../.env.production -f docker-compose.prod.yml ps
   curl -fsS http://127.0.0.1:${APP_PORT:-3000}/health/ready

   If 127.0.0.1:3000 is already taken (another service on the host), set APP_PORT in
   .env.production (e.g. 3001); the container still listens on 3000. The backend
   port is published to 127.0.0.1 only.

6. Optional profiles:
   docker compose --env-file ../.env.production -f docker-compose.prod.yml --profile media up -d clamav
   docker compose --env-file ../.env.production -f docker-compose.prod.yml --profile voice up -d livekit

7. TLS: a ready nginx server block (TLS + WebSocket upgrade) is in ops/nginx/riderjourney.conf;
   or run Caddy on the host with the Caddyfile (upstream 127.0.0.1:APP_PORT),
   or add a server block to an existing nginx that proxies
   `location / { proxy_pass http://127.0.0.1:APP_PORT; proxy_set_header Upgrade $http_upgrade;
   proxy_set_header Connection "upgrade"; }` so /v1/realtime upgrades.
   If the domain belongs to a Cloudflare account you cannot edit, use a domain you
   control or add an A/AAAA record yourself. Do not rotate existing tokens.

Notes
- NODE_ENV=production refuses AUTH_MODE=local; set AUTH_MODE=oidc + OIDC_* to go live.
- Without S3 media credentials, media endpoints are unavailable; with
  MEDIA_SCANNER=none, uploads stay 'unscanned' and are never served to others.
- Backend port is bound to 127.0.0.1 only; never expose 3000 directly.