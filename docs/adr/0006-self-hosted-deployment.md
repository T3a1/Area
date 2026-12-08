# 0006. Self-hosted deployment

- **Status**: Proposed
- **Date**: 2026-12-07
- **Why this deserves a record**: where AREA runs decides how the stack is packaged, how OAuth callbacks and webhooks reach the server, how the APK talks to it, and what the team must operate itself.

## Context
- The team does not want a managed platform: no Supabase, Vercel, EAS cloud or other PaaS. The database, the server and the web client run on hardware we control, and the stack must run locally with one command for development and the defense.
- The team has a machine at home running **Fedora Server**; it will be exposed to the Internet through **Tailscale**. No public IP, port forwarding or domain name is planned.
- The subject expects a Docker Compose stack built and started with `docker compose build` and `docker compose up`, with the server, the web client and a service that builds the Android APK, served by the web client. Ports and paths below follow the usual AREA layout; to be checked against the subject before M25.
- Things that need a public HTTPS address: OAuth redirect URIs (most providers refuse plain HTTP outside `localhost`), webhooks pushed by external services, and the Android release APK, which blocks cleartext HTTP (seen in the React Native spike, ADR-0004).
- Tasks concerned: M01 (#56, Compose skeleton), M25 (#94, full stack + APK build), F17 (CD, no manual steps), SYS-BACKUP (candidate feature).

## Alternatives considered
- **Managed platforms (Vercel, Supabase, Render, EAS)**: least operations work; rejected by the team, and the subject's evaluation runs the Compose stack anyway, so we would maintain two deployment paths.
- **Rented VPS with a public IP and a domain**: classic and robust; rejected for now because it costs money and the home server is already there. Moving later only means running the same Compose file elsewhere.
- **Port forwarding on the home router + dynamic DNS**: no third party; rejected because it exposes the home network, depends on the ISP (CGNAT) and leaves certificates to us.
- **TLS in the reverse proxy (Caddy with Let's Encrypt, Nginx + certbot, Traefik)**: needs a domain and inbound ports 80/443; unnecessary when Tailscale Funnel terminates TLS.
- **Tailscale Funnel without a reverse proxy, one port per service** (443 → web, 8443 → server): no proxy to configure; rejected because the web client and the API would have different origins (CORS everywhere) and Funnel only offers three ports.
- **Building images on the server** (`docker compose build` from a `git pull`): no registry; rejected for production because the deployed image would not be the one CI tested, and builds (APK above all) are slow on the server. It remains the local workflow.
- **Podman + podman-compose** (Fedora's default): rootless and preinstalled; rejected because Compose features we rely on (health-check conditions, build contexts, profiles) behave differently, and every teammate develops with Docker.

## Decision
**One Docker Compose stack, run as is locally and on our Fedora server, exposed through Tailscale Funnel.**

- **Local**: `docker compose build && docker compose up` starts everything, with no account or cloud service needed:
  - `db`: `postgres:18` (ADR-0003), health check, named volume;
  - `server`: NestJS API on `8080`, starts after `db` is healthy;
  - `client_mobile`: builds the release APK (`expo prebuild` + `assembleRelease`, no EAS, ADR-0004) into a shared volume, then exits;
  - `client_web`: **Caddy** serving the React build on `8081`, `/client.apk` from the shared volume, and proxying `/api` (and `/about.json`) to `server`.
  - An optional `docker-compose.override.yml` adds hot reload for development.
- **Production**: the same `docker-compose.yml` plus `docker-compose.prod.yml` (images from the registry, restart policies, no source mounts) on the Fedora Server machine, with **Docker Engine** from Docker's official repository.
- **Exposure and TLS**: `tailscaled` runs on the host; `tailscale funnel --bg 8081` publishes `client_web` at `https://<machine>.<tailnet>.ts.net` with an automatic certificate. That single origin serves the web client, the API under `/api`, OAuth callbacks, webhooks and the APK. Nothing else is published: SSH and the database stay reachable only inside the tailnet.
- **Images**: CI builds the `server`, `client_web` and `client_mobile` images and pushes them to **GitHub Container Registry (GHCR)**, tagged with the commit SHA.
- **Deploy**: at MVP, by hand over Tailscale SSH: `docker compose pull && docker compose up -d`. At F17, a CD job joins the tailnet with an ephemeral auth key and runs the same command (workflow in `.github/`, reviewed by David).
- **Secrets**: a `.env` file on the server, readable by the deploy user only, never committed; `.env.example` stays the reference (David). Tailscale auth keys live in CI secrets.
- **Backups**: a scheduled `pg_dump` (container or systemd timer) to a volume, copied off the machine; restore tested with `pg_restore` (SYS-BACKUP).
- **Fedora specifics**: SELinux stays enforcing, bind mounts use the `:Z` label; `firewalld` opens nothing to the LAN beyond what Docker needs.

## Consequences
- ➕ No cloud account or bill; the stack the evaluators run locally is the one in production.
- ➕ One public HTTPS origin with a stable name for OAuth redirect URIs, webhooks and the APK's server address, without opening the home router.
- ➕ Moving to a rented server later means installing Docker and Tailscale and running the same files.
- ➖ We operate the machine ourselves: OS and Docker updates, disk space, monitoring. Accepted; `GET /health` (SYS-HEALTH) gives a first signal.
- ➖ Availability depends on one home machine, its power and its Internet line; an outage stops the service, including webhook delivery (external services may retry or drop events). Accepted for a student project; the defense runs on the local stack anyway.
- ➖ We depend on Tailscale (free plan, Funnel limited to ports 443/8443/10000, bandwidth limits, `*.ts.net` name we don't own). Accepted; replacing it means a domain plus a TLS proxy, with no change to the Compose stack.
- ➖ A locally built release APK pointing at `http://` (emulator, LAN) is blocked by Android's cleartext rule: either use the Funnel HTTPS address, or allow cleartext for local builds through `expo-build-properties`. To settle in M25 with the mobile owner.
- ➖ GHCR ties image storage to GitHub; images must be public or the server needs a read token.
