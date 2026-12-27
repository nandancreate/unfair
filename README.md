# UNFAIR — 2027 Placement Index

**Live Site:** https://unfair-u5e.pages.dev  
**API Endpoint:** https://unfair-2027-api.pc2027-api.workers.dev

![UNFAIR — 2027 Placement Index](docs/preview.png)

A minimalist, **zero-login**, crowd-sourced placement timetable for the **2027 graduating batch**, built for $0/month free-tier scalability on Cloudflare Pages + Cloudflare Workers (Hono) + Cloudflare D1.

## Architecture

- `packages/shared` (`@pc2027/shared`): Shared Zod validation schemas, TypeScript types, and RFC 5545 `.ics` calendar generator.
- `apps/api` (`@pc2027/api`): Hono API on Cloudflare Workers backed by Cloudflare D1 (`migrations/0001_init.sql`, `migrations/0002_seed.sql`), Cloudflare Turnstile verification, IP-hashed rate limiting, and `Cache-Control: public, s-maxage=60, stale-while-revalidate=300` edge caching.
- `apps/web` (`@pc2027/web`): React 19 + TypeScript + Vite + Tailwind CSS v4 (Hairline & Ink tokens) + GSAP micro-interactions + TanStack Query optimistic mutations + `localStorage` shortlist (`unfair2027_prefs`).

## Local Development

```bash
# 1. Install dependencies
pnpm install

# 2. Create & migrate local Cloudflare D1 database
pnpm db:migrate:local

# 3. Start API (http://localhost:8787) and Web (http://localhost:5173)
pnpm dev
```

## Production Deployment (Cloudflare Free Tier)

```bash
# 1. Create production D1 database & set database_id in apps/api/wrangler.toml
cd apps/api
npx wrangler d1 create unfair-2027-db

# 2. Apply migrations & seed data to production D1
npx wrangler d1 migrations apply unfair-2027-db --remote

# 3. Configure secrets
npx wrangler secret put TURNSTILE_SECRET_KEY

# 4. Deploy Hono API to Cloudflare Workers
npx wrangler deploy

# 5. Build & deploy frontend to Cloudflare Pages
cd ../web
pnpm build
npx wrangler pages deploy dist
```
