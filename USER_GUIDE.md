# XORJA Customer Guide

This guide reflects the storefront routes and controls present in the application. Availability of live database-backed features should be confirmed on the current deployment.

## Browse and find products

- Home: visit / for featured content and product sections.
- Catalog: /products lists published products. Search, choose a category, and sort by price, best seller, featured, newest, or new arrival where products have those flags.
- Product page: open a product to view its description, images, price, availability, and any active variants. Product reviews are available when present; submitted reviews are moderated and only approved reviews are shown.
- Product images are served from saved image URLs. An image upload service must be configured by the store for admin uploads.

## Cart

Open /cart or add an item from a product page. The cart supports guest use and signed-in accounts. Cart state is stored through the application database; do not assume it is available if the database service is unhealthy.

## Checkout and placing an order

At /checkout, provide customer name, phone, email if requested, delivery address, city, district, postal code, and optional order notes. Checkout uses the store's configured delivery charges and may accept a coupon.

Payment options depend on configuration:

- Cash on Delivery is available in the checkout flow.
- SSLCOMMERZ, bKash, or Nagad options appear only when the store's gateway configuration enables them.

Placing an order writes order/customer/stock records and may start an external payment flow. Do not submit a real checkout as a smoke test. Use a separately configured sandbox only with the store owner's authorization.

## Track an order

Use /track-order with the order number and phone number associated with that order. The result can include order/payment status, delivery tracking details, totals, items, and status history.

## Customer account

The routes /account, /account/login, /account/register, and /account/reset-password provide account access. Signed-in customers can view or edit their profile, manage addresses, see order history, wishlist products, and change their password.

A password-reset route exists, but this repository does not currently configure a reset-email sender. Do not expect an email-based reset link until delivery is configured. Contact the store through /contact for support.

## Contact and newsletter

The contact page submits an inquiry to the application. The current code stores the message; an email notification is not confirmed. Newsletter signup stores the submitted email in the application database; a mailing-service integration is not confirmed.

## Privacy

Orders, profile details, saved addresses, cart items, and contact messages may contain personal information. Use real personal data only when placing an actual order. Never submit test orders, initiate payments, or register disposable accounts on production without authorization.
