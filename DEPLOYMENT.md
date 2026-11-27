# XORJA.COM — Installation, Cloudflare Deployment & Operations Guide

Official Brand: **XORJA** (`https://xorja.com`)  
GitHub Repository: `https://github.com/ahmedwasimprince018-hash/xorja.com` (`main` branch)
Cloudflare Worker Name: `xorja-com`
Contact: `01577001381` (Phone & WhatsApp) • `xorja.inbox@gmail.com` • Dhaka, Bangladesh

---

## 1. Windows One-Click BAT Automation

| Script | Purpose |
| --- | --- |
| `RUN-XORJA.bat` | Starts the local development server at `http://localhost:3000` (auto-checks Node, installs dependencies only if needed, generates Prisma Client, and preserves existing `prisma/dev.db`). |
| `UPDATE-XORJA.bat` | Full validation (`npm`, Prisma, TypeScript, Next.js build, OpenNext Cloudflare build), safe Git commit (never stages `.env` or `dev.db`), pushes `main` to GitHub, and triggers Cloudflare auto-deployment. |
| `BACKUP-XORJA.bat` | Creates a dated project backup folder and `.zip` in `backups/`, excluding `node_modules`, `.next`, `.open-next`, `.git`, `.env*`, `*.db`, and secrets. |
| `CHECK-XORJA.bat` | Runs 12 PASS/FAIL health checks across Node, npm, Git, branch, dependencies, Prisma, database config, TypeScript, Next.js build, Wrangler, and OpenNext config without printing secret values. |

> **Tip:** Close any running `RUN-XORJA.bat` terminal window before running `UPDATE-XORJA.bat` so Windows does not lock `node_modules/.prisma/client/query_engine-windows.dll.node` during Prisma regeneration.

---

## 2. Local Development Setup (SQLite)

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template for local development (already configured in .env)
cp .env.example .env

# 3. Generate Prisma Client & initialize SQLite database (only on a fresh setup)
npx prisma generate
npx prisma db push
npx tsx prisma/seed.ts

# 4. Start development server (or double-click RUN-XORJA.bat)
npm run dev
```

- Public Storefront: `http://localhost:3000`
- Admin Dashboard: `http://localhost:3000/admin` (credentials from local `.env`)

---

## 3. Cloudflare Workers Deployment (`xorja-com`)

XORJA runs on **Cloudflare Workers** via **`@opennextjs/cloudflare`** (`open-next.config.ts` + `wrangler.jsonc`).

### Why PostgreSQL is Required in Production
- Cloudflare Workers has no persistent local disk for SQLite `file:./dev.db`.
- XORJA uses atomic `prisma.$transaction(async (tx) => ...)` in checkout, stock reservation, order cancellation/returns, inventory adjustments, and payment callbacks. Cloudflare D1 does not support ACID interactive transactions, whereas **PostgreSQL** (`@prisma/adapter-pg` + `pg`) supports full ACID transactions.
- During Cloudflare builds (`npm run cf:build` or Cloudflare Workers Builds), `scripts/build-next.mjs` automatically selects `prisma/schema.postgresql.prisma` and generates the PostgreSQL Prisma Client. Local development continues using `prisma/schema.prisma` (`sqlite`) and `prisma/dev.db`.

### Step A: Provision Production PostgreSQL Database
1. Use the existing Neon project and production branch. Runtime traffic uses pooled DATABASE_URL; Prisma schema/migration commands use DATABASE_URL_UNPOOLED through directUrl.
2. Keep local .env pointed at SQLite. Pull test-branch variables into a separate ignored file such as .env.neon-test.local; never pull Neon values over .env.
3. The PostgreSQL initial migration is versioned at prisma/migrations/20261127_initial_postgresql/migration.sql. Its reviewed plan is additive: 24 tables, 48 indexes, 22 foreign keys, and no DROP or data-changing statements.
4. Before any production migration, take a Neon branch snapshot and verify it. Apply only reviewed versioned migrations with prisma migrate deploy after separate approval. Do not use db push or migrate dev against production.
5. Do not run prisma/seed.ts on production. It is not the SQLite importer, has a fallback admin credential, and may update existing category fields.

Local SQLite stays configured in .env and is not replaced by Neon branch URLs.

### Step B: Configure Cloudflare Workers Environment & Secrets
In **Cloudflare Dashboard → Workers & Pages → `xorja-com` → Settings → Variables and Secrets** (or via `npx wrangler secret put <KEY>`), set:

| Variable | Type | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Not required when HYPERDRIVE is bound | Optional fallback only; never put it in Wrangler `vars` |
| `HYPERDRIVE` | Binding | xorja-neon-production, using the Neon direct endpoint; TLS required, query cache disabled |
| `SESSION_SECRET` | Secret | 64-char random hex string for customer sessions |
| `ADMIN_SESSION_SECRET` | Secret | Separate 64-char random hex string for admin sessions |
| `NEXT_PUBLIC_SITE_URL` | Variable | `https://xorja.com` (also set in `wrangler.jsonc` `vars`) |
| `CLOUDINARY_CLOUD_NAME` | Secret | Required for admin image uploads on Cloudflare Workers |
| `CLOUDINARY_API_KEY` | Secret | Required for admin image uploads on Cloudflare Workers |
| `CLOUDINARY_API_SECRET` | Secret | Required for admin image uploads on Cloudflare Workers |
| `SSLCOMMERZ_*`, `BKASH_*`, `NAGAD_*` | Secret | Optional Bangladesh online payment gateway credentials |
| `SMTP_*` | Secret | Optional transactional email settings |

The current Worker code prefers `HYPERDRIVE.connectionString` and falls back to `DATABASE_URL`. The xorja-neon-production Hyperdrive resource is created and its ID is bound in `wrangler.jsonc`.

### Step C: Cloudflare Workers Builds Settings (GitHub Auto-Deploy)
In **Cloudflare Dashboard → Workers & Pages → `xorja-com` → Settings → Build**:
- **Repository:** `ahmedwasimprince018-hash/xorja.com` (`main` branch)
- **Root directory:** `/`
- **Build command:** `npm run cf:build`
- **Deploy command:** `npx opennextjs-cloudflare deploy --config wrangler.deploy.jsonc`
- **Worker name (`wrangler.deploy.jsonc`):** `xorja-com` (matches `WORKER_SELF_REFERENCE` binding)
- **Workers.dev:** Keep enabled for `xorja-com`; no custom domain is required.
- The deployment-only config mirrors `wrangler.jsonc` and sets `remote: true` only on `HYPERDRIVE` so OpenNext's local platform proxy can use the deployed binding during deploy. Keep `wrangler.jsonc` unchanged for local SQLite development.

### Step D: Everyday Update Workflow
1. Edit files on your desktop and test locally with `RUN-XORJA.bat`.
2. Close `RUN-XORJA.bat`, then double-click `UPDATE-XORJA.bat`.
3. `UPDATE-XORJA.bat` runs all checks, builds Next.js + OpenNext Cloudflare, commits safely, and pushes `main` to GitHub — Cloudflare automatically builds and deploys `https://xorja.com`.

---

## 4. Security & Credential Rotation

- `.gitignore` blocks `.env`, `.env.local`, `.dev.vars`, `*.db`, `*.key`, `*.pem`, `.open-next/`, `.wrangler/`, and `backups/`.
- If any secret or `.env` was ever committed previously in Git history:
  1. Immediately rotate `DATABASE_URL` password, `SESSION_SECRET`, `ADMIN_SESSION_SECRET`, payment keys, and admin password.
  2. Rewrite history using `git filter-repo` (or BFG Repo-Cleaner) and force-push only after rotating credentials.

---

## 5. SQLite-to-Neon Migration Runbook (Approval Required)

### Prepared state
- A dated, SHA-256-verified copy of prisma/dev.db was created outside the project under %LOCALAPPDATA%\XORJA-backups. The live SQLite file was not modified.
- SQLite contains 300 rows. The import allowlist is Category, Product, ProductImage, ProductVariant, SiteSetting, Banner, Page, and ShippingMethod.
- AdminUser is provisioned separately. AuditLog remains excluded pending review. Session and CartItem are never imported.
- scripts/migrate-sqlite-to-postgres.mjs requires a direct Neon test-branch URL, an explicit TEST_BRANCH target label, and a matching expected endpoint host. It validates every target table and column before opening its transaction. Any unique/FK conflict or count mismatch rolls back the complete import.
- The transaction rollback path was tested with a disposable SQLite fixture via XORJA_SQLITE_SOURCE: a synthetic Category insert was followed by a deliberate duplicate Product conflict; the transaction rolled back and all test-branch counts stayed unchanged. The original dev.db was untouched.
- No Neon branch was created during preparation. Current Neon non-system schemas had zero base tables and zero rows at inspection time.

### Test branch and backup
Run only after explicit approval to create Neon branches. Create a no-compute pre-migration snapshot, then a separate test branch with a compute. The command suppresses connection credentials:

~~~powershell
$tag = Get-Date -Format 'yyyyMMdd-HHmmss'
npx.cmd neon@latest branches create --project-id cool-firefly-42608444 --name "xorja-pre-migration-$tag" --parent production --no-compute --no-secrets
$testBranch = "xorja-migration-test-$tag"
npx.cmd neon@latest branches create --project-id cool-firefly-42608444 --name $testBranch --parent production --no-secrets
npx.cmd neon@latest env pull --project-id cool-firefly-42608444 --branch $testBranch --env DATABASE_URL --env DATABASE_URL_UNPOOLED --env NEON_BRANCH --env NEON_BRANCH_ID --file .env.neon-test.local
~~~

The explicit --file preserves SQLite .env. .env.neon-test.local is covered by the .env.* ignore rule. Verify the Neon CLI reports the selected test branch before loading its variables. Do not print or commit either connection string.

### Review and apply the test migration
The initial migration SQL is generated from the PostgreSQL schema, not by diffing SQLite against PostgreSQL. Confirm migration.sql contains no DROP, DELETE, UPDATE, or TRUNCATE before applying it.

~~~powershell
$envText = Get-Content .env.neon-test.local
$env:DATABASE_URL = (($envText | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1).Substring('DATABASE_URL='.Length).Trim().Trim('"').Trim("'"))
$env:DATABASE_URL_UNPOOLED = (($envText | Where-Object { $_ -match '^DATABASE_URL_UNPOOLED=' } | Select-Object -First 1).Substring('DATABASE_URL_UNPOOLED='.Length).Trim().Trim('"').Trim("'"))
$env:NEON_BRANCH = (($envText | Where-Object { $_ -match '^NEON_BRANCH=' } | Select-Object -First 1).Substring('NEON_BRANCH='.Length).Trim().Trim('"').Trim("'"))
$env:NEON_BRANCH_ID = (($envText | Where-Object { $_ -match '^NEON_BRANCH_ID=' } | Select-Object -First 1).Substring('NEON_BRANCH_ID='.Length).Trim().Trim('"').Trim("'"))
$env:XORJA_TEST_BRANCH_NAME = $testBranch
if ($env:NEON_BRANCH -eq 'production' -or $env:NEON_BRANCH -ne $env:XORJA_TEST_BRANCH_NAME) { throw 'Selected Neon branch is not the requested test branch.' }
$env:XORJA_TEST_DATABASE_HOST = ([uri]$env:DATABASE_URL_UNPOOLED).Host
$env:XORJA_MIGRATION_TARGET = 'TEST_BRANCH'
try {
  node .\node_modules\prisma\build\index.js migrate deploy --schema prisma\schema.postgresql.prisma
  if ($LASTEXITCODE -ne 0) { throw 'Test-branch migration failed.' }
  node .\scripts\migrate-sqlite-to-postgres.mjs
  if ($LASTEXITCODE -ne 0) { throw 'Test-branch data import failed.' }
} finally {
  Remove-Item Env:\DATABASE_URL,Env:\DATABASE_URL_UNPOOLED,Env:\NEON_BRANCH,Env:\NEON_BRANCH_ID,Env:\XORJA_TEST_BRANCH_NAME,Env:\XORJA_TEST_DATABASE_HOST,Env:\XORJA_MIGRATION_TARGET -ErrorAction SilentlyContinue
}
~~~

Expected schema changes are creation of the Prisma migration history table, 24 application tables, 48 indexes, and 22 foreign keys. No existing application tables or rows are replaced by this initial migration. The importer runs only after the test-branch migration succeeds. It imports only the eight allowlisted tables and verifies each table's row-count increase before committing.

### Foreign-key deletion review
The initial migration creates these existing schema policies; it does not delete any rows:
- Deleting an Order cascades to OrderItem, Payment, and OrderStatusHistory. Do not physically delete completed orders/payments; prefer retention or soft-delete policy.
- Deleting a Product cascades to ProductImage, ProductVariant, InventoryLog, wishlist/cart links, and Review. This would remove inventory history. OrderItem product/variant references use SET NULL so the order snapshot remains.
- AuditLog has no foreign key and is not cascade-deleted. Category deletion is RESTRICTED while products reference it.
- User deletion cascades to sessions, addresses, wishlist, and carts; Order.userId is set null. The import allowlist excludes Session and CartItem regardless.
### Data verification and rollback
1. Compare source and target counts for all eight allowlisted tables. Expect 8 Category, 86 Product, 155 ProductImage, 11 ProductVariant, 1 SiteSetting, 2 Banner, 6 Page, and 2 ShippingMethod rows from the inspected SQLite copy.
2. Confirm Session, CartItem, AdminUser, and AuditLog were not imported. Run read-only storefront/product queries against the test branch and verify product-image references resolve.
3. On any importer conflict, the whole transaction rolls back. Do not resolve by deleting or overwriting target rows; inspect the conflict and prepare a reviewed mapping.
4. Keep the pre-migration branch as rollback point. If test verification fails, discard only the test branch after review; production remains untouched. For a future production change, restore/cut over only under separate approval. Do not reset or drop the production branch to roll back.
5. pg_dump and pg_restore are not installed in the current environment. If a portable dump is required, install PostgreSQL client tools before production approval. The Neon snapshot branch is the prepared rollback mechanism.

### Admin account provisioning
`AdminUser` is intentionally excluded from the SQLite importer. The login code uses `bcryptjs` with cost 12 (`src/lib/auth.ts`). `scripts/provision-admin.mjs` is create-only: it requires an explicitly pinned Neon branch name and ID, uses `DATABASE_URL_UNPOOLED` (direct Neon endpoint with TLS), refuses production unless `--allow-production` is explicitly supplied, and stops without changing an account if the normalized email already exists. It never prints the password, hash, email, or connection string. It writes only `AdminUser`; it does not create sessions or audit records.

The PostgreSQL Prisma client is generated separately under `node_modules/.prisma/xorja-postgresql-client`, so generating it does not replace the default SQLite client. Required process environment variables are `DATABASE_URL_UNPOOLED`, `NEON_BRANCH`, and `NEON_BRANCH_ID`. `ADMIN_EMAIL` and `ADMIN_NAME` are optional; `ADMIN_PASSWORD` is optional and, when omitted, the utility asks for it without echo. Never put a password in a command argument or a saved shell command.

For the existing Neon test branch, load only these values from the ignored `.env.neon-test.local`, verify them against the selected branch, then run the provisioning utility. The snippet does not print the connection string and leaves `.env` untouched:

~~~powershell
$expectedBranch = 'xorja-migration-test-20261127-092537'
$expectedBranchId = 'br-green-heart-bemvypjf'
$envLines = Get-Content .env.neon-test.local
foreach ($key in 'DATABASE_URL_UNPOOLED','NEON_BRANCH','NEON_BRANCH_ID') {
  $line = $envLines | Where-Object { $_ -match "^$key=" } | Select-Object -First 1
  if (!$line) { throw "Missing $key in .env.neon-test.local" }
  $value = $line.Substring($key.Length + 1).Trim().Trim('"').Trim("'")
  [Environment]::SetEnvironmentVariable($key, $value, 'Process')
}
if ($env:NEON_BRANCH -ne $expectedBranch -or $env:NEON_BRANCH_ID -ne $expectedBranchId) {
  throw 'The selected Neon branch is not the verified migration test branch.'
}
$env:ADMIN_EMAIL = Read-Host 'Temporary test admin email'
$env:ADMIN_NAME = 'XORJA Test Admin'
try {
  $env:DATABASE_URL = $env:DATABASE_URL_UNPOOLED
  node .\node_modules\prisma\build\index.js generate --schema prisma\schema.postgresql.prisma
  if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL Prisma client generation failed.' }
  node .\scripts\provision-admin.mjs --expect-branch $expectedBranch --expect-branch-id $expectedBranchId
  if ($LASTEXITCODE -ne 0) { throw 'Admin provisioning failed.' }
} finally {
  Remove-Item Env:\DATABASE_URL,Env:\DATABASE_URL_UNPOOLED,Env:\NEON_BRANCH,Env:\NEON_BRANCH_ID,Env:\ADMIN_EMAIL,Env:\ADMIN_NAME,Env:\ADMIN_PASSWORD -ErrorAction SilentlyContinue
  $envLines = $null
}
~~~

Use a password manager or the utility's hidden prompt. If using a secret manager, inject `ADMIN_PASSWORD` only into the current process; do not echo it, put it in PowerShell history, or save it in `.env`. The password must have at least 16 printable ASCII characters, uppercase and lowercase letters, a number and a symbol; bcrypt input is limited to 72 UTF-8 bytes. Verify the test account with the existing `verifyPassword` function, then remove only that disposable test account and confirm the test branch returns to its previous row counts.

Provisioning does not rotate credentials: a duplicate email is refused and no public admin registration/reset endpoint exists. For an admin password rotation, obtain separate approval, use a separately reviewed one-time operation with the same branch pinning and hidden password handling, hash with `bcryptjs.hash(password, 12)`, update only the selected `AdminUser.passwordHash`, and revoke that admin's active sessions in the same transaction. Do not reuse this create-only utility or use `seed.ts`; its fallback credential is unsafe for production. Keep AuditLog separate until reviewed.
