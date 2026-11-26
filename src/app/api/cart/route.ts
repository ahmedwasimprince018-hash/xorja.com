import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCartPayload, getOrCreateCartOwner } from "@/lib/cart";

const addCartSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().nullable().optional(),
  quantity: z.number().int().min(1).max(99).default(1),
});

const updateCartSchema = z.object({
  itemId: z.string().min(1),
  quantity: z.number().int().min(0).max(99),
});

export async function GET() {
  try {
    const owner = await getOrCreateCartOwner(false);
    const cart = await getCartPayload(owner.userId, owner.sessionToken);
    return NextResponse.json(cart);
  } catch (err) {
    console.error("GET /api/cart error:", err);
    return NextResponse.json({ error: "Failed to load cart" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = addCartSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid cart request", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { productId, variantId = null, quantity } = parsed.data;
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { variants: true },
    });

    if (!product || !product.isPublished) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    if (!product.priceAvailable) {
      return NextResponse.json(
        { error: "Price is not set for this item yet. Please contact XORJA to inquire." },
        { status: 400 }
      );
    }

    let availableStock = product.stock;
    if (variantId) {
      const variant = product.variants.find((v) => v.id === variantId && v.isActive);
      if (!variant) {
        return NextResponse.json({ error: "Selected variant is unavailable" }, { status: 400 });
      }
      availableStock = variant.stock;
    }

    if (availableStock <= 0) {
      return NextResponse.json({ error: "Product is out of stock" }, { status: 400 });
    }

    const owner = await getOrCreateCartOwner(true);
    const existing = await prisma.cartItem.findFirst({
      where: owner.userId
        ? { userId: owner.userId, productId, variantId }
        : { sessionToken: owner.sessionToken!, productId, variantId },
    });

    const newQty = (existing?.quantity || 0) + quantity;
    if (newQty > availableStock) {
      return NextResponse.json(
        { error: `Only ${availableStock} unit(s) available in stock` },
        { status: 400 }
      );
    }

    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: newQty },
      });
    } else {
      await prisma.cartItem.create({
        data: {
          userId: owner.userId,
          sessionToken: owner.sessionToken,
          productId,
          variantId,
          quantity: newQty,
        },
      });
    }

    const cart = await getCartPayload(owner.userId, owner.sessionToken);
    return NextResponse.json(cart);
  } catch (err) {
    console.error("POST /api/cart error:", err);
    return NextResponse.json({ error: "Failed to add to cart" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = updateCartSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid quantity update" }, { status: 400 });
    }

    const owner = await getOrCreateCartOwner(false);
    if (!owner.userId && !owner.sessionToken) {
      return NextResponse.json({ error: "Cart session not found" }, { status: 404 });
    }

    const item = await prisma.cartItem.findFirst({
      where: {
        id: parsed.data.itemId,
        ...(owner.userId ? { userId: owner.userId } : { sessionToken: owner.sessionToken! }),
      },
      include: { product: true, variant: true },
    });

    if (!item) {
      return NextResponse.json({ error: "Cart item not found" }, { status: 404 });
    }

    if (parsed.data.quantity === 0) {
      await prisma.cartItem.delete({ where: { id: item.id } });
    } else {
      const maxStock = item.variant ? item.variant.stock : item.product.stock;
      if (parsed.data.quantity > maxStock) {
        return NextResponse.json(
          { error: `Only ${maxStock} unit(s) available in stock` },
          { status: 400 }
        );
      }
      await prisma.cartItem.update({
        where: { id: item.id },
        data: { quantity: parsed.data.quantity },
      });
    }

    const cart = await getCartPayload(owner.userId, owner.sessionToken);
    return NextResponse.json(cart);
  } catch (err) {
    console.error("PATCH /api/cart error:", err);
    return NextResponse.json({ error: "Failed to update cart" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const itemId = req.nextUrl.searchParams.get("itemId");
    const owner = await getOrCreateCartOwner(false);
    if (!owner.userId && !owner.sessionToken) {
      return NextResponse.json({ items: [], subtotal: 0, itemCount: 0, allFreeDelivery: false });
    }
    const ownerWhere = owner.userId
      ? { userId: owner.userId }
      : { sessionToken: owner.sessionToken! };

    if (itemId) {
      await prisma.cartItem.deleteMany({ where: { id: itemId, ...ownerWhere } });
    } else {
      await prisma.cartItem.deleteMany({ where: ownerWhere });
    }

    const cart = await getCartPayload(owner.userId, owner.sessionToken);
    return NextResponse.json(cart);
  } catch (err) {
    console.error("DELETE /api/cart error:", err);
    return NextResponse.json({ error: "Failed to remove item" }, { status: 500 });
  }
}
