# XORJA Deployment Guide

## Targets and current settings

- Repository: https://github.com/ahmedwasimprince018-hash/xorja.com
- Branch: main
- Worker: xorja-com
- workers.dev entry: https://xorja-com.ahmed-wasim-prince018.workers.dev
- Root directory: /
- Build command: npm run cf:build
- Deploy command: npx opennextjs-cloudflare deploy --config wrangler.deploy.jsonc

Cloudflare Workers Builds should run on its Linux build image. Confirm the repository integration and latest Build History in Cloudflare before relying on a deployment. A Git push is not proof that the build or runtime succeeded.

## Local versus deployment Wrangler files

wrangler.jsonc is the base project configuration used by local development and Wrangler validation. It contains the xorja-com Worker, compatibility settings, OpenNext assets, WORKER_SELF_REFERENCE, and HYPERDRIVE binding.

wrangler.deploy.jsonc mirrors the base config and adds remote: true only to HYPERDRIVE. OpenNext's deploy command initializes a local platform proxy while preparing deployment; remote binding mode lets that proxy use the configured remote Hyperdrive binding instead of requiring a local Postgres connection string. It does not change the Hyperdrive resource ID or origin. Keep both files aligned when the base Worker config changes, and do not add local connection strings to either file.

The Worker runtime uses Hyperdrive to reach the existing Neon PostgreSQL database. src/lib/prisma.ts reads HYPERDRIVE.connectionString first. A DATABASE_URL Worker secret is not required when that binding is present, unless the application deliberately needs the fallback. Do not put database credentials in Wrangler vars. Production database migration is not part of this build/deploy command.

wrangler.jsonc currently sets NEXT_PUBLIC_SITE_URL to https://xorja.com. workers.dev smoke tests may therefore show canonical metadata for the custom domain. This does not change the request URL or add a custom domain.

## Local validation

    npm ci
    npm run typecheck
    npm run lint
    npm run cf:build

The Cloudflare build selects prisma/schema.postgresql.prisma and generates the PostgreSQL client before building OpenNext. It creates the .open-next bundle. It does not seed or migrate a database.

For a Wrangler configuration dry run after a successful build:

    npx wrangler deploy --dry-run --config wrangler.deploy.jsonc

For a local preview, use the project's OpenNext preview command only when a safe local binding configuration is available. The remote Hyperdrive binding is meant for the deployment path; local emulation may require a local PostgreSQL connection.

## Workers Builds configuration

In Cloudflare Dashboard, open Workers & Pages, select xorja-com, then its Settings/Build configuration. Verify:

- GitHub repository and main branch
- Root directory /
- Build command npm run cf:build
- Deploy command npx opennextjs-cloudflare deploy --config wrangler.deploy.jsonc
- Linux environment
- workers.dev enabled

A push to main should start the configured automatic build. Do not run an additional manual deploy after the build system has deployed the same commit.

## Worker secrets and variables

Use Cloudflare Worker secrets/settings for runtime secrets. The code expects a session secret in production; image uploads require Cloudinary configuration on Workers. Payment gateway credentials are optional and should be enabled only after the merchant account is configured. SMTP variables do not guarantee email delivery unless the app has an actual sender integration.

HYPERDRIVE is configured as a binding, not as a secret value. Check the binding name and Worker target before changing anything. Never copy secret values into logs, repository files, or chat. Local SQLite configuration remains in the ignored local .env.

## Safe release sequence

1. Review Git changes and ensure local env files, SQLite data, credentials, generated output, and local-only documents are not staged.
2. Run typecheck, lint, and the Linux Cloudflare build.
3. Review the exact commit and push normally to main. update.bat performs validation, asks before committing, and does not force-push or manually deploy.
4. Confirm Cloudflare picked up that commit in Build History. Check the configured build and deploy commands in the build log.
5. Confirm the new Worker version and Ready status in Cloudflare.
6. Run GET-only smoke checks for /, /api/health, /api/categories, /api/products?limit=5, /products, /cart, and /admin/login. Confirm response bodies and runtime logs as available.
7. Do not create orders, call payment flows, change inventory, or modify admin/customer records for smoke testing.

## Rollback

Worker code rollback and database rollback are separate operations. If a release fails, use Cloudflare Dashboard → Workers & Pages → xorja-com → Deployments to select/redeploy the previous known-good Worker version. Verify the selected version and workers.dev response afterward. Do not reset the Neon branch to roll back an application deployment.

No database migration is part of the automatic deployment command. If a future approved release includes a schema migration, prepare its own backup/snapshot and rollback plan before applying it; reverting Worker code does not reverse a database migration.

## Troubleshooting build/deploy failures

- Build fails before OpenNext output: inspect the first failing command in the Linux build log; confirm Node/npm install from package-lock and Prisma schema selection.
- OpenNext bundle exists but deploy reports missing compiled config: confirm Build and Deploy run in the same Workers Builds job/workspace and deploy is executed after cf:build.
- Deploy requests a local Hyperdrive Postgres URL: confirm the deployment command uses wrangler.deploy.jsonc and only its HYPERDRIVE binding has remote: true.
- Wrong Worker/config warning: stop. Confirm xorja-com and the expected account in Wrangler before retrying.
- Worker returns 500 on database-backed pages: inspect sanitized runtime logs and Hyperdrive/Prisma binding configuration. Do not run a migration or database write as a diagnostic.
- Prisma WebAssembly import error: confirm the PostgreSQL schema has engineType client, @prisma/adapter-pg and pg are installed, src/lib/prisma.ts passes the adapter, and the latest Linux build generated the PostgreSQL client. Verify the active version before claiming the issue is fixed.
