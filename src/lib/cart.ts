import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { CART_COOKIE, getCurrentCustomer } from "./auth";

export async function getOrCreateCartOwner(createTokenIfMissing = false) {
  const customer = await getCurrentCustomer();
  if (customer) {
    return { userId: customer.id, sessionToken: null as string | null };
  }
  const cookieStore = await cookies();
  let token = cookieStore.get(CART_COOKIE)?.value || null;
  if (!token && createTokenIfMissing) {
    token = crypto.randomBytes(24).toString("hex");
    cookieStore.set(CART_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return { userId: null as string | null, sessionToken: token };
}

export async function mergeGuestCartIntoUser(userId: string) {
  const cookieStore = await cookies();
  const guestToken = cookieStore.get(CART_COOKIE)?.value;
  if (!guestToken) return;

  const guestItems = await prisma.cartItem.findMany({
    where: { sessionToken: guestToken },
  });
  if (guestItems.length === 0) return;

  for (const item of guestItems) {
    const existing = await prisma.cartItem.findFirst({
      where: {
        userId,
        productId: item.productId,
        variantId: item.variantId,
      },
    });
    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: existing.quantity + item.quantity },
      });
      await prisma.cartItem.delete({ where: { id: item.id } });
    } else {
      await prisma.cartItem.update({
        where: { id: item.id },
        data: { userId, sessionToken: null },
      });
    }
  }
}

export async function getCartPayload(userId: string | null, sessionToken: string | null) {
  if (!userId && !sessionToken) {
    return { items: [], subtotal: 0, itemCount: 0, allFreeDelivery: false };
  }
  const where = userId ? { userId } : { sessionToken: sessionToken! };
  const rows = await prisma.cartItem.findMany({
    where,
    include: {
      product: {
        include: {
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
          category: { select: { nameEn: true, slug: true } },
        },
      },
      variant: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const items = rows
    .filter((r) => r.product && r.product.isPublished && r.product.priceAvailable)
    .map((r) => {
      const basePrice =
        r.variant?.price ??
        (r.product.salePrice !== null && r.product.salePrice > 0
          ? r.product.salePrice
          : r.product.regularPrice);
      const maxStock = r.variant ? r.variant.stock : r.product.stock;
      const safeQty = Math.min(Math.max(1, r.quantity), Math.max(1, maxStock));
      return {
        id: r.id,
        productId: r.productId,
        variantId: r.variantId,
        name: r.product.nameEn || r.product.name,
        nameBn: r.product.name,
        slug: r.product.slug,
        sku: r.variant?.sku || r.product.sku,
        image: r.variant?.image || r.product.images[0]?.url || "/uploads/xorja/xorja-logo.jpg",
        variantLabel: r.variant?.name || null,
        unitPrice: basePrice,
        regularPrice: r.product.regularPrice,
        quantity: safeQty,
        stock: maxStock,
        freeDelivery: r.product.freeDelivery,
        lineTotal: basePrice * safeQty,
      };
    });

  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const allFreeDelivery = items.length > 0 && items.every((i) => i.freeDelivery);

  return { items, subtotal, itemCount, allFreeDelivery };
}
