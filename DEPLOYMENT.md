# Deployment documentation

The maintained Cloudflare Workers release instructions are in [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md). It documents the GitHub main → Workers Builds flow, the two Wrangler configs, Hyperdrive, verification, and rollback.

- Local development uses SQLite and must retain the existing .env and prisma/dev.db.
- Production uses PostgreSQL through the Cloudflare HYPERDRIVE binding.
- Do not run a production migration, seed, importer, or manual deploy as part of the normal GitHub update flow.
- Use update.bat to validate and push reviewed changes. Cloudflare's GitHub integration performs the configured build/deploy; verify Build History and the active Worker version before reporting success.
- See DATABASE_DOCUMENTATION.md for model/relation behavior and TROUBLESHOOTING.md for safe diagnostics.

The repository contains a versioned PostgreSQL initial migration and a separate SQLite importer. They are not run by update.bat or the Cloudflare build. Any migration/import requires a separately reviewed backup, target-branch identity check, and explicit authorization.
