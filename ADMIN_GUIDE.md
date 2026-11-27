# XORJA Admin Guide

This guide describes controls present in the current admin UI and API. It is based on src/components/admin, src/app/admin, and src/app/api/admin. It is not a claim that every live database-backed route has been smoke-tested successfully.

## Sign-in, session, and logout

- Login page: /admin/login. Local URL: http://localhost:3000/admin/login.
- Dashboard: /admin. An unauthenticated visit redirects to /admin/login.
- The login identifier is an email address. AdminUser has an email field and the login form asks for email; there is no separate username field.
- Password verification uses bcryptjs compare against AdminUser.passwordHash. Password creation in the application uses bcryptjs with cost factor 12.
- Successful sign-in creates an admin session. The browser receives an HttpOnly cookie named xorja_admin_session; the database stores an HMAC-SHA-256 digest of the random session token, not the raw token. The admin session expires after 12 hours.
- Logout revokes the current session and clears its cookie.
- Admin cookies use SameSite=Lax and Secure in production.
- The login API applies an in-memory limit of 8 attempts per IP per minute. This counter is process-local, not a distributed rate limiter.
- Production requires ADMIN_SESSION_SECRET or SESSION_SECRET with at least 32 bytes. Keep the value in Cloudflare Worker secrets.
- No public admin registration or admin password-reset endpoint is present. The customer password-reset route is separate and currently has no configured email sender.
- scripts/provision-admin.mjs is create-only and refuses an existing normalized email. It is not a password rotation tool.

### Actual administrator credentials

A real production AdminUser email/password has not been verified in this documentation task, and passwords cannot be recovered from password hashes. The login form's example email is a placeholder, not a verified account. See the ignored local-only ADMIN_ACCESS.local.md for this status. Do not put credentials in this guide, Git, terminal commands, or support messages. If the password is unavailable, use a separately reviewed, approved password-rotation procedure; do not run seed.ts.

## Dashboard

The Overview panel fetches current database data from /api/admin/overview and displays:

- Total Revenue, Total Orders, Pending Orders, Delivered, Customers, and Products with a low-stock count.
- A seven-day sales chart in BDT.
- Up to eight recent orders.
- Low-stock alerts for published products at five units or fewer.

The revenue calculation includes orders in PENDING, CONFIRMED, PROCESSING, SHIPPED, and DELIVERED status. It is an application summary, not an accounting ledger. Cancelled, returned, and refunded orders are excluded. The UI does not show separate Processing or Cancelled KPI cards. The API also fetches recent customers and best sellers, but the current Overview UI does not render those lists.

Access: sign in at /admin, then select Overview. The panel is read-only.

## Products

Access: Admin → Products. The panel lists products, supports name/SKU search and category filtering, and provides Add, Edit, Duplicate, Delete, Import JSON, and Export CSV actions.

The editor/API supports:

- Bengali and English names, slug, SKU, brand/category, short and full descriptions, specifications.
- Regular price, sale price, price-available flag, stock, low-stock threshold, availability, weight/unit.
- Featured, new-arrival, best-seller, published/draft, and free-delivery flags.
- Product images/gallery, primary-image selection, alt text/order, and SEO title/description.

Product variants are represented in the database schema and storefront, but the admin product editor does not expose a variant-management UI. The API can filter by published/draft/low-stock/out-of-stock, but the current panel only presents category filtering and text search.

JSON import matches by SKU and can update existing products; review the file before importing. CSV export is available from the panel.

Product deletion is destructive: related images, variants, inventory logs, cart/wishlist links, and reviews may cascade-delete according to the schema. Order item snapshots remain, with product references set null. Prefer unpublishing when preserving history matters.

## Categories

Access: Admin → Categories. The list shows category names, English names, slug, image, and product count.

The panel can create a category with name, English name, description, image URL/upload, and sort order. It can delete a category only when the API confirms no products reference it. A category edit API exists, but the current panel has no edit control. The panel does not expose a parent-category hierarchy editor.

## Orders

Access: Admin → Orders. The panel supports search, status filtering, CSV export, order detail view, and browser printing.

The detail view/API exposes:

- Order number, status and payment status.
- Customer name, phone, email, delivery address, city, district, postal code, and order notes.
- Product name/SKU/image/variant snapshot, quantity, unit price, and line total.
- Subtotal, discount/coupon, shipping and total.
- Payment method and payment records.
- Courier name, tracking number, and chronological status history.

An admin can update order status, payment status, courier/tracking details, and an optional history note. Status history is created for status changes. The API recognizes PENDING, CONFIRMED, PROCESSING, SHIPPED, DELIVERED, CANCELLED, RETURNED, and REFUNDED. Cancelling or returning an order can restore stock and create inventory history; do not use these controls as a test against production orders.

## Customers

Access: Admin → Customers. Search is by name, email, or phone. The panel displays name, email, phone, order count, joined date, and active/suspended status. An admin can toggle the customer account's active status; there is no customer-delete control.

The authenticated API response additionally includes each customer's saved addresses and order summaries (order number, total, status, and date), but the current Customers panel does not display those address details or an individual order-history view. The Customers CSV report includes name, email, phone, order count, total spend, and joined date. Customer password hashes are not returned.

Order details are a separate path where the customer delivery/contact information for that order is visible.

## Inventory

Access: Admin → Inventory. The panel lists low-stock products sorted by stock and shows at most 35 products, plus recent inventory history. Quick adjustments include minus one, plus five, and plus twenty. Adjustments change stock and create InventoryLog records; these are production database writes. Use only for real stock operations.

## Coupons

Access: Admin → Coupons. The panel can create and delete coupon codes. The editor supports code, discount type/value, minimum order amount, usage limit, and expiry. The list shows code, discount, minimum order, and used count. No coupon edit control is exposed in the panel, although an API update handler exists.

## Content & Pages

Access: Admin → Content & Pages.

- Banners: title, subtitle, badge, CTA text/link, placement, sort order and active status are represented. The panel saves banner fields but does not provide a complete image/create/delete workflow; the API can create/update and delete banners.
- Pages: the panel edits existing page title and content. The API can upsert a page by slug and saves SEO title/description and publish status, but the panel does not expose every field or a page delete control.
- Contact messages: recent messages are returned by the API (up to 50), including sender name/email/phone/message/date. The panel does not show subject/status in its current table; status update exists in the API.
- Shipping methods and newsletter subscribers are returned by the content API, but the current panel does not render management lists for them. The API supports shipping create/update/delete; no newsletter management control exists in the panel.
- There is no AuditLog viewer in the admin navigation or current panel.

## Reports

Access: Admin → Reports. The panel provides CSV downloads for Sales, Inventory, Customers, and Discounts/Coupons. The reports API also returns JSON summaries and up to 50 rows for orders, products, customers, and coupons.

The summary includes revenue, subtotal, discounts, shipping, order count, delivered/cancelled counts, product count, low-stock count and customer count. Treat downloaded reports as sensitive customer/business data.

## Settings

Access: Admin → Settings. The panel edits store name, tagline, phone, WhatsApp, support email, currency and symbol, Dhaka/outside-Dhaka delivery charges, announcement text, and announcement active status.

A Payment Gateways area reports whether supported integrations appear configured. It does not edit gateway credentials. Payment secrets belong in Cloudflare secrets/environment settings, not in SiteSetting or source control. No admin role/permission-management UI is present.

## Image uploads

Product/category/banner image upload uses the admin upload API. It validates image content and limits files to 5 MB; accepted formats are JPEG, PNG, WebP, and GIF. On Cloudflare Workers, configure Cloudinary environment keys as Worker secrets. Without them, the route can return service unavailable; local-disk fallback is not durable Worker storage. XORJA is not using Neon Object Storage for uploads.

## Audit events and permissions

Selected admin actions write AuditLog events, including login, product/category/coupon/customer changes, order status changes, banner/page changes, settings, inventory, and imports. There is no UI to browse AuditLog. AdminUser has a role field, but the current dashboard does not expose account/permission management or separate role-based feature panels.
