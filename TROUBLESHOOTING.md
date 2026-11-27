# XORJA Troubleshooting

Use the first concrete error in the local terminal or Cloudflare Build History. Do not print .env values, Worker secrets, passwords, hashes, or database URLs.

| Symptom | Likely area to inspect | Safe next step |
| --- | --- | --- |
| npm or Next build fails | Node/npm version, dependency install, TypeScript or lint error | Use npm ci from the lockfile, then run npm run typecheck and npm run lint. Fix the first reported source error. |
| Windows EPERM creating .next files | A running Next/Node process, file lock, permissions, antivirus, disk space | Stop only the project's dev/build process, inspect the named path and free space, then retry once. Do not delete source, .env, or SQLite data. Use Cloudflare Linux Workers Builds for the production bundle if Windows remains blocked. |
| Cloudflare build fails | Workers Builds root/build command, package install, Prisma schema selection | Root must be / and build command npm run cf:build. Inspect the first failing log line; do not upgrade unrelated packages. |
| OpenNext says compiled config is missing | Deploy ran without the build artifact or in a different workspace | Ensure cf:build completes in the same job before the deploy command. Confirm .open-next/worker.js is produced. |
| Deploy asks for local Postgres URL for Hyperdrive | Wrong Wrangler config or local binding emulation | Deploy with npx opennextjs-cloudflare deploy --config wrangler.deploy.jsonc. Check remote: true exists only on that config's HYPERDRIVE entry. Do not add a local or production URL to Wrangler config. |
| HTTP 500 on a page/API | Runtime exception, Prisma client/binding, database availability | Check Worker logs for a sanitized error and verify the active version and bindings. Do not probe by writing data. |
| Prisma WebAssembly error mentioning __wbindgen_cast | Generated Prisma client/engine selection or adapter not in bundle | Confirm engineType = client in the PostgreSQL schema and the runtime constructs PrismaPg and passes it to PrismaClient. Rebuild on Linux and test the new version. A previous deployment was reported with this error; do not assume a later fix is live until verified. |
| Database connection fails | HYPERDRIVE binding, origin endpoint, Neon compute, TLS/network | Verify binding name/resource in Cloudflare and endpoint availability without printing the connection string. Never silently change to another branch or use production credentials to test a test branch. |
| Admin login fails | Wrong email/password, inactive account, missing session secret, database outage, rate limit | Use the email associated with the existing AdminUser and verify active status through an approved channel. There is no public admin reset/registration endpoint. Do not run seed.ts or paste credentials into logs/chat. |
| Admin upload fails | Cloudinary secrets absent/invalid, unsupported file, over 5 MB | Configure Cloudinary values as Worker secrets and retry with JPEG/PNG/WebP/GIF under the limit. Workers local disk is not durable storage. |
| Product/category save fails | Admin session, same-origin rejection, validation or unique slug/SKU | Inspect the sanitized API response and server log. Check slug/SKU uniqueness; do not retry destructive requests blindly. |
| Git push rejected | Remote main advanced or authentication/permission issue | Fetch and inspect divergence. Integrate changes with a normal reviewed merge/rebase; never force-push or discard local edits. |
| Cloudflare auto-build did not start | GitHub integration, branch filter, build settings, webhook | In Workers Builds, confirm repository, main branch, root /, build command and deploy command. Do not launch a duplicate manual deployment until Build History is checked. |
| Cart or checkout unavailable | Database/runtime or validation issue | Use read-only page/API checks. Do not submit a live order or initiate payment as a test. |

Never run migrations, seed data, or import scripts on production as a troubleshooting step.
