# XORJA.COM — Installation, Deployment & Operations Guide

Official Brand: **XORJA** (`https://xorja.com`)  
Contact: `01577001381` (Phone & WhatsApp) • `xorja.inbox@gmail.com` • Dhaka, Bangladesh

---

## 1. Local Installation & Startup

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template and configure secrets
cp .env.example .env

# 3. Generate Prisma Client & initialize SQLite database
npx prisma generate
npx prisma db push

# 4. Seed XORJA brand products, categories, banners, pages & admin account
npx tsx prisma/seed.ts

# 5. Start development server
npm run dev
```

- Public Storefront: `http://localhost:3000`
- Admin Dashboard: `http://localhost:3000/admin` (sign in with `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` from `.env`)

---

## 2. Production Deployment (PostgreSQL + HTTPS at `https://xorja.com`)

### A. Switch Prisma to PostgreSQL
1. Provision a PostgreSQL 15+ database (e.g., managed Postgres, RDS, Neon, Supabase, or local PostgreSQL).
2. Copy the PostgreSQL schema:
   ```bash
   cp prisma/schema.postgresql.prisma prisma/schema.prisma
   ```
3. Set `DATABASE_URL` in production `.env`:
   ```env
   DATABASE_URL="postgresql://xorja_user:STRONG_PASSWORD@db-host:5432/xorja_prod?schema=public"
   NEXT_PUBLIC_SITE_URL="https://xorja.com"
   NODE_ENV="production"
   ```
4. Generate secure 64-char random secrets for `SESSION_SECRET` and `ADMIN_SESSION_SECRET`.
5. Run migrations and seed:
   ```bash
   npx prisma generate
   npx prisma migrate deploy
   npx tsx prisma/seed.ts
   ```
   > **Important:** Immediately change `SEED_ADMIN_PASSWORD` before seeding in production or update the admin password after first login.

### B. Build & Process Manager
```bash
npm run build
npm run start
```
Run behind **Nginx** or **Caddy** with Let's Encrypt TLS certificates for `xorja.com` and `www.xorja.com`:
- `next.config.ts` automatically issues a **301 permanent redirect** from `www.xorja.com` → `https://xorja.com`.
- Security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) are enforced by `next.config.ts`.

---

## 3. Backup & Rollback Strategy

1. **Legacy Backup:** The original archived static site (`index.html`, `products/`, `contact/`, `_next/`, `assets/`, `offline_state.db`, reports) is preserved in `_backup_legacy/`. Original `xorja/` and `dkxmy7tds/` assets remain untouched.
2. **Database Backups:**
   - PostgreSQL daily automated snapshot: `pg_dump "$DATABASE_URL" | gzip > backups/xorja_$(date +%F).sql.gz`
   - Keep 14+ days of encrypted off-server backups.
3. **Zero-Downtime Rollback:** Keep the previous build release directory (`release-prev`) and restore database snapshot before restarting `pm2` / `systemd` if a schema migration fails.

---

## 4. External Credentials Needed for Optional Live Integrations

The system works out-of-the-box with **Cash on Delivery (COD)**, **local image uploads** (`/public/uploads/custom/`), and **SQLite/PostgreSQL**. Provide the following `.env` variables when enabling third-party services:

| Feature | Required Environment Variables | Notes |
| --- | --- | --- |
| **SSLCommerz** | `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_IS_LIVE` | Enables live Cards / MFS verification & IPN webhooks |
| **bKash Tokenized** | `BKASH_APP_KEY`, `BKASH_APP_SECRET`, `BKASH_USERNAME`, `BKASH_PASSWORD`, `BKASH_IS_LIVE` | Enables live bKash checkout & server execution verify |
| **Nagad** | `NAGAD_MERCHANT_ID`, `NAGAD_MERCHANT_NUMBER`, `NAGAD_PUBLIC_KEY`, `NAGAD_PRIVATE_KEY`, `NAGAD_IS_LIVE` | Required for Nagad merchant signing |
| **SMTP Emails** | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Order confirmation & password reset emails |
| **Cloudinary Upload** | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Optional; local `/api/admin/upload` works without it |
