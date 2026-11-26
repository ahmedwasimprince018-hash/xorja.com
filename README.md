# XORJA (`https://xorja.com`)

**Tagline:** *Shop smart, shop Xorja.* • *Hold your style*

Complete production e-commerce storefront and administration platform built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, and **Prisma ORM**.

## Features

- **Public Storefront (`/`):** Manageable hero & promotional banners, featured products, new arrivals, best sellers, recommended products, category collections, live search, and newsletter signup.
- **Catalog & Product Pages (`/products`, `/products/[slug]`):** Full filtering, sorting, pagination, image gallery with zoom, variant selection, stock enforcement, Wishlist, Add to Cart, Express Buy Now, customer reviews, related products, and recently viewed items.
- **Cart & Checkout (`/cart`, `/checkout`):** Persistent DB-backed cart merged on sign-in, Dhaka (`৳80`) / Outside Dhaka (`৳130`) Cash on Delivery calculation, coupon validation, atomic stock reservation, and configurable Bangladesh gateways (SSLCommerz, bKash, Nagad).
- **Customer Account (`/account`):** Registration, login, password reset, profile & password management, address book, order history, order tracking (`/track-order`), and wishlist.
- **Admin Dashboard (`/admin`):** Role-isolated authentication, live DB KPIs & 7-day sales chart, Product CRUD + multi-image upload + JSON/CSV import/export, Order Management + status history + printable invoices + CSV export, Category management, Customer management, Inventory adjustments & logs, Coupons, CMS Banners/Pages/Messages, Reports, and Store Settings.
- **SEO & Security:** Dynamic `sitemap.xml`, `robots.txt`, JSON-LD (`Organization`, `Product`, `BreadcrumbList`), canonical URLs, `www` 301 redirect, bcrypt password hashing, HTTP-only HMAC-SHA256 DB sessions, rate limiting, and MIME/magic-byte upload verification.

See [DEPLOYMENT.md](./DEPLOYMENT.md) for installation, PostgreSQL migration, and production deployment instructions.
