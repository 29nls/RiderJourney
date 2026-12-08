# Deploy backend RiderJourney (production compose)

Prereq: Docker + compose plugin, `openssl`, a host that can reach the internet.

1. Clone / update:
   git clone https://github.com/29nls/RiderJourney.git && cd RiderJourney/ops
   (or `git pull` in an existing checkout)

2. Secrets:
   cp .env.production.example ../.env.production
   # fill in DB password + secrets; keep NODE_ENV=development until OIDC exists

3. Build and bring up datastores:
   docker compose -f docker-compose.prod.yml build
   docker compose -f docker-compose.prod.yml up -d postgres redis

4. Migrations (run once per release):
   docker compose -f docker-compose.prod.yml run --rm backend node dist/db/migrate-cli.js up

5. Backend:
   docker compose -f docker-compose.prod.yml up -d backend
   docker compose -f docker-compose.prod.yml ps
   curl -fsS http://127.0.0.1:${APP_PORT:-3000}/health/ready

6. Optional profiles:
   docker compose -f docker-compose.prod.yml --profile media up -d clamav
   docker compose -f docker-compose.prod.yml --profile voice up -d livekit

7. TLS: run Caddy on the host with the Caddyfile, pointing at 127.0.0.1:APP_PORT.
   If the domain is behind someone else's Cloudflare account you cannot edit, use a
   domain you control, or open one port and point an A/AAAA record yourself.

Notes
- NODE_ENV=production refuses AUTH_MODE=local; set AUTH_MODE=oidc + OIDC_* to go live.
- Without S3 media credentials, media endpoints are unavailable; with
  MEDIA_SCANNER=none, uploads stay 'unscanned' and are never served to others.
- Backend port is bound to 127.0.0.1 only; never expose 3000 directly.