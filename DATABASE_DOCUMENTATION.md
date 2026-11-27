# XORJA Database Documentation

## Architecture and schema selection

XORJA has two Prisma schemas with matching application models:

- prisma/schema.prisma uses SQLite and is intended for local development.
- prisma/schema.postgresql.prisma uses PostgreSQL and is intended for Cloudflare Workers production.

The PostgreSQL generator has engineType client and a separate generated-client output. src/lib/prisma.ts uses Prisma's PostgreSQL adapter (@prisma/adapter-pg with pg) for PostgreSQL. On Cloudflare it prefers the HYPERDRIVE binding's connection string, with DATABASE_URL as a fallback. Local SQLite uses the standard Prisma client without the pg adapter.

Do not point local SQLite tooling at a production connection. The PostgreSQL datasource also defines DATABASE_URL_UNPOOLED for direct schema/migration operations. Worker requests use Hyperdrive. No credentials or connection URLs belong in this document.

A PostgreSQL initial migration is checked into prisma/migrations/20261127_initial_postgresql. This document does not assert that the migration has been applied to production or that production tables have been queried. No migration or data write is part of documentation maintenance.

Statuses, roles, payment types, and availability values are stored as strings in the Prisma models rather than Prisma enum types.

## Models

The following are the 24 models defined by the schemas. Field lists highlight the application data fields; generated IDs and timestamps are included where useful.

| Model | Purpose and important fields | Relations / app use |
| --- | --- | --- |
| User | Customer identity: name, email, phone, passwordHash, isActive, resetToken, resetTokenExpiry, createdAt, updatedAt | Has Address, Order, WishlistItem, CartItem, Review, and customer Session records. Admin customer panel exposes selected profile/order data, never passwordHash. |
| AdminUser | Admin identity: name, email, passwordHash, role, isActive, lastLoginAt, createdAt, updatedAt | Has admin Session records. Used by admin login; there is no admin-user management UI. |
| Session | tokenHash, actorType, userId/adminUserId, expiresAt, createdAt | Belongs to either a customer or admin identity; supports database-backed sessions. Raw session tokens are not stored as the session identifier. |
| Category | name, nameEn, slug, description, image, parentId, sortOrder, isActive, timestamps | Self-relation for parent/children; has Products. Used in catalog and admin category panel. |
| Product | name/nameEn, slug, sku, brand, categoryId, descriptions, specifications, regularPrice, salePrice, priceAvailable, stock, lowStockThreshold, availability, weight/unit, featured/new/bestseller/published/freeDelivery flags, salesCount, SEO fields, timestamps | Belongs to Category; has ProductImage, ProductVariant, InventoryLog, OrderItem, WishlistItem, CartItem, and Review. |
| ProductImage | productId, url, alt, sortOrder, isPrimary, createdAt | Belongs to Product; galleries and primary catalog image. |
| ProductVariant | productId, name, sku, color, size, weight, price, stock, image, isActive, timestamps | Belongs to Product; referenced by cart/order item/inventory records. Product page can use active variants. |
| InventoryLog | productId, variantId, changeAmount, previousStock, newStock, reason, referenceId, createdBy, createdAt | Belongs to Product and optionally ProductVariant; records stock changes. Admin inventory panel reads/writes it. |
| Address | userId, label, fullName, phone, addressLine, city, district, postalCode, isDefault, timestamps | Belongs to User; customer address book. |
| WishlistItem | userId, productId, createdAt | Belongs to User and Product; unique user/product pair. |
| CartItem | userId, sessionToken, productId, variantId, quantity, timestamps | Optional User, Product, optional ProductVariant; cart persists across browsing/login. |
| Order | orderNumber, userId, customerName/Phone/Email, deliveryAddress, city, district, postalCode, orderNotes, subtotal, discountAmount, couponCode, shippingCost, totalAmount, paymentMethod, paymentStatus, status, trackingNumber, courierName, timestamps | Optional User; has OrderItem, Payment, and OrderStatusHistory. Checkout and admin order management. |
| OrderItem | orderId, productId, variantId, productName, productSlug, sku, image, variantLabel, unitPrice, quantity, lineTotal | Belongs to Order; optional Product/Variant links. Snapshot fields preserve purchased item details if catalog records later disappear. |
| Payment | orderId, provider, transactionId, amount, currency, status, rawResponse, verifiedAt, timestamps | Belongs to Order; payment gateway records and callback verification. |
| OrderStatusHistory | orderId, fromStatus, toStatus, note, changedBy, createdAt | Belongs to Order; admin status timeline. |
| Coupon | code, description, discountType/value, minOrderAmount, maxDiscountAmount, usageLimit, usedCount, expiresAt, isActive, timestamps | Used by checkout validation and admin coupons/reports. |
| Review | productId, userId, authorName, rating, comment, isApproved, createdAt | Belongs to Product and optionally User; only approved reviews are public. |
| SiteSetting | key, value, updatedAt | Key/value settings; store settings are serialized as JSON by the settings library. Admin Settings reads/writes this model. |
| Banner | title, subtitle, badgeText, ctaText/link, imageUrl, placement, sortOrder, isActive, timestamps | Storefront promotional content; edited through admin content API/panel. |
| Page | slug, title, content, seoTitle/seoDescription, isPublished, updatedAt | Static/CMS pages, resolved by the dynamic [slug] page. |
| ShippingMethod | name, region, cost, freeAbove, estimatedDays, isActive, timestamps | Shipping configuration consumed by checkout/settings logic; no full management list is shown in current admin UI. |
| ContactMessage | name, email, phone, subject, message, status, createdAt | Contact submissions; admin content panel shows a subset of fields. |
| NewsletterSubscriber | email, createdAt | Newsletter signup records; no newsletter-service integration or admin list UI is confirmed. |
| AuditLog | actorType, actorId, actorEmail, action, entityType, entityId, details, ipAddress, createdAt | Selected admin/auth actions are recorded. No AuditLog viewer is present. |

## Important relation and deletion behavior

- Deleting an Order cascades to its OrderItem, Payment, and OrderStatusHistory rows. Do not physically delete retained orders as a routine admin action.
- Deleting a Product cascades to ProductImage, ProductVariant, InventoryLog, WishlistItem, CartItem, and Review where configured. OrderItem product and variant links use SET NULL, preserving the order snapshot fields.
- Deleting a User cascades to sessions, addresses, wishlist and cart rows. Order.userId is set null, retaining the order record and customer snapshot.
- Deleting a Category referenced by products is restricted; the API refuses category deletion while products remain.
- ProductVariant deletion can null optional variant references in historical OrderItem/CartItem/InventoryLog records where defined.
- Session belongs to a user or admin and cascades when that identity is deleted. AuditLog has no cascading relation to an admin row.

Verify the exact datasource schema before any migration. Never use db push or migrate dev against production; use the reviewed migration history and a separate approved migration procedure.
