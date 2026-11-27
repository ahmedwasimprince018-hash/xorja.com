# XORJA

XORJA is a Bangladesh-focused e-commerce storefront and admin application. The public interface supports product discovery, cart and checkout, customer accounts, order tracking, and store content.

- Live workers.dev site: https://xorja-com.ahmed-wasim-prince018.workers.dev
- GitHub: https://github.com/ahmedwasimprince018-hash/xorja.com
- Production Worker: xorja-com

The workers.dev address is the current live entry point. A successful Worker deployment does not by itself confirm that every database-backed route is healthy; see the deployment guide for verification checks.

## Technology

- Next.js 15 App Router, React 19, TypeScript
- Tailwind CSS 4
- Prisma 6
- SQLite for local development; PostgreSQL for the Cloudflare runtime
- PostgreSQL driver adapter: @prisma/adapter-pg with pg
- Cloudflare Workers using @opennextjs/cloudflare and Wrangler
- Neon PostgreSQL reached from the Worker through the HYPERDRIVE binding
- bcryptjs for password hashing

Versions are controlled by package.json and package-lock.json. Avoid unrelated dependency upgrades during a deployment fix.

## Project map

- src/app — public pages, admin pages, and App Router API handlers
- src/components — storefront and shared UI
- src/components/admin — dashboard panels
- src/lib — Prisma, authentication, cart, settings, payment, and utility code
- prisma/schema.prisma — local SQLite schema
- prisma/schema.postgresql.prisma — Cloudflare/production PostgreSQL schema
- prisma/migrations — versioned PostgreSQL migration history
- scripts/build-next.mjs — schema-aware Next.js build wrapper
- scripts/build-cloudflare.mjs — Cloudflare OpenNext build wrapper
- scripts/migrate-sqlite-to-postgres.mjs — allowlisted data importer; not part of normal development or deployment
- public — static assets and local public files
- wrangler.jsonc — base Worker configuration
- wrangler.deploy.jsonc — deployment-only config with remote Hyperdrive emulation

## Local development

Install dependencies once with npm ci. Keep the existing .env and SQLite database. For a fresh checkout only, copy .env.example to .env and confirm DATABASE_URL points to a local SQLite file before starting. Do not replace an existing .env.

Start the server with npm run dev or double-click RUN-XORJA.bat. That script preserves an existing prisma/dev.db, but if the database is missing it runs Prisma db push and prisma/seed.ts. Do not run it when .env points at Neon or another shared database.

Open http://localhost:3000. Admin page: http://localhost:3000/admin. Local admin credentials depend on the local database; the repository does not verify a real production admin account.

## Build and validation

Run npm run typecheck, npm run lint, and npm run build for the standard local checks. The production Cloudflare build is npm run cf:build. It generates the PostgreSQL Prisma Client and builds the OpenNext Worker bundle; it does not run a database migration.

For Cloudflare release steps, see DEPLOYMENT_GUIDE.md.

## GitHub update flow

Review changed files and run update.bat from the project root. It checks the branch and remote, runs safe validation, shows the files it plans to commit, asks for a commit message and confirmation, then pushes normally to main. It never force-pushes, migrates, seeds, or manually deploys.

If Cloudflare Workers Builds is connected to GitHub main, the push should trigger the configured Linux build/deploy workflow. Confirm the actual result in Cloudflare Build History; update.bat does not claim deployment success.

## Database connections

Local development uses SQLite with prisma/schema.prisma and DATABASE_URL from the local .env. Production uses the PostgreSQL schema and Prisma's pg adapter. In the Cloudflare Worker, src/lib/prisma.ts prefers HYPERDRIVE.connectionString and can fall back to DATABASE_URL. Hyperdrive connects the Worker to the existing Neon PostgreSQL service. Keep credentials in ignored local env files or Cloudflare Worker secrets; never add them to docs, Wrangler vars, Git, or chat.

The PostgreSQL schema and initial migration are present in the repository. This documentation does not claim that a production migration has been run or that the live database was queried.

## Start here as a developer

1. Read this README, ADMIN_GUIDE.md, USER_GUIDE.md, DATABASE_DOCUMENTATION.md, and DEPLOYMENT_GUIDE.md.
2. Inspect the relevant route/component and API handler before changing a feature.
3. Preserve both Prisma providers and use the matching schema for the target runtime.
4. Keep local SQLite data intact; use a Neon test branch for separately approved database work.
5. Run typecheck and lint; use Cloudflare's Linux build for the deployment bundle.
6. Review git status and the staged diff before approving update.bat.
