import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentCustomer, checkRateLimit, getClientIp } from "@/lib/auth";
import { getCartPayload, getOrCreateCartOwner } from "@/lib/cart";
import { getStoreSettings } from "@/lib/settings";
import {
  getPaymentGatewayCapabilities,
  initiateBkashPayment,
  initiateSSLCommerzPayment,
} from "@/lib/payments";

const orderSchema = z.object({
  customerName: z.string().trim().min(2, "Full name is required").max(120),
  customerPhone: z
    .string()
    .trim()
    .regex(/^(\+?880|0)?1[3-9]\d{8}$/, "Enter a valid Bangladesh phone number (e.g. 01XXXXXXXXX)"),
  customerEmail: z.string().trim().email().optional().or(z.literal("")),
  deliveryAddress: z.string().trim().min(5, "Delivery address is required").max(400),
  city: z.string().trim().min(2, "City is required").max(100),
  district: z.string().trim().min(2, "District is required").max(100),
  postalCode: z.string().trim().max(20).optional().default(""),
  orderNotes: z.string().trim().max(500).optional().default(""),
  couponCode: z.string().trim().max(40).optional().default(""),
  paymentMethod: z.enum(["COD", "SSLCOMMERZ", "BKASH", "NAGAD"]).default("COD"),
  directItem: z
    .object({
      productId: z.string(),
      variantId: z.string().nullable().optional(),
      quantity: z.number().int().min(1).max(99),
    })
    .optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = await getClientIp();
    const rate = checkRateLimit(`order:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many checkout attempts. Try again in ${rate.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = orderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please check your delivery details.", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const customer = await getCurrentCustomer();
    const settings = await getStoreSettings();
    const capabilities = getPaymentGatewayCapabilities();

    // Verify selected payment method is enabled and configured (never simulate online success)
    const cap = capabilities.find((c) => c.id === data.paymentMethod);
    if (!cap) {
      return NextResponse.json({ error: "Unsupported payment method" }, { status: 400 });
    }
    if (data.paymentMethod !== "COD" && !cap.configured) {
      return NextResponse.json(
        {
          error: `${cap.label} is not configured yet (missing: ${cap.missingEnvVars.join(", ")}). Please select Cash on Delivery.`,
        },
        { status: 400 }
      );
    }

    // Gather items either from directItem (Buy Now) or active cart
    let orderLineInputs: Array<{
      productId: string;
      variantId: string | null;
      quantity: number;
    }> = [];

    const cartOwner = await getOrCreateCartOwner(false);
    if (data.directItem) {
      orderLineInputs = [
        {
          productId: data.directItem.productId,
          variantId: data.directItem.variantId ?? null,
          quantity: data.directItem.quantity,
        },
      ];
    } else {
      const cart = await getCartPayload(cartOwner.userId, cartOwner.sessionToken);
      orderLineInputs = cart.items.map((i) => ({
        productId: i.productId,
        variantId: i.variantId,
        quantity: i.quantity,
      }));
    }

    if (orderLineInputs.length === 0) {
      return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
    }

    // Compute shipping based on district/city & store settings
    const isDhaka =
      data.district.trim().toLowerCase() === "dhaka" ||
      data.city.trim().toLowerCase() === "dhaka";
    const shippingMethods = await prisma.shippingMethod.findMany({ where: { isActive: true } });
    const dhakaMethod = shippingMethods.find((m) => m.region === "DHAKA");
    const outsideMethod = shippingMethods.find((m) => m.region === "OUTSIDE_DHAKA");
    const baseShippingCost = isDhaka
      ? dhakaMethod?.cost ?? settings.deliveryDhakaCost
      : outsideMethod?.cost ?? settings.deliveryOutsideDhakaCost;

    // Atomic database transaction for stock verification, order creation, inventory decrement
    const result = await prisma.$transaction(async (tx) => {
      let subtotal = 0;
      let allFreeDelivery = true;
      const preparedItems: Array<{
        productId: string;
        variantId: string | null;
        productName: string;
        productSlug: string;
        sku: string;
        image: string | null;
        variantLabel: string | null;
        unitPrice: number;
        quantity: number;
        lineTotal: number;
        previousStock: number;
      }> = [];

      for (const line of orderLineInputs) {
        const product = await tx.product.findUnique({
          where: { id: line.productId },
          include: {
            images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
            variants: true,
          },
        });
        if (!product || !product.isPublished || !product.priceAvailable) {
          throw new Error(`Product unavailable for purchase: ${line.productId}`);
        }

        let unitPrice =
          product.salePrice !== null && product.salePrice > 0
            ? product.salePrice
            : product.regularPrice;
        let currentStock = product.stock;
        let variantLabel: string | null = null;
        let sku = product.sku;
        let image = product.images[0]?.url || null;

        if (line.variantId) {
          const v = product.variants.find((vr) => vr.id === line.variantId && vr.isActive);
          if (!v) throw new Error(`Selected variant unavailable for ${product.nameEn || product.name}`);
          currentStock = v.stock;
          if (v.price && v.price > 0) unitPrice = v.price;
          variantLabel = v.name;
          sku = v.sku;
          if (v.image) image = v.image;
        }

        if (currentStock < line.quantity) {
          throw new Error(
            `Insufficient stock for ${product.nameEn || product.name}. Available: ${currentStock}`
          );
        }

        if (!product.freeDelivery) allFreeDelivery = false;

        const lineTotal = unitPrice * line.quantity;
        subtotal += lineTotal;

        preparedItems.push({
          productId: product.id,
          variantId: line.variantId,
          productName: product.nameEn || product.name,
          productSlug: product.slug,
          sku,
          image,
          variantLabel,
          unitPrice,
          quantity: line.quantity,
          lineTotal,
          previousStock: currentStock,
        });
      }

      // Validate coupon server-side
      let discountAmount = 0;
      let appliedCoupon: string | null = null;
      if (data.couponCode) {
        const code = data.couponCode.toUpperCase();
        const coupon = await tx.coupon.findUnique({ where: { code } });
        if (!coupon || !coupon.isActive) {
          throw new Error("Invalid or inactive coupon code");
        }
        if (coupon.expiresAt && coupon.expiresAt < new Date()) {
          throw new Error("Coupon has expired");
        }
        if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
          throw new Error("Coupon usage limit reached");
        }
        if (subtotal < coupon.minOrderAmount) {
          throw new Error(`Minimum order of ৳${coupon.minOrderAmount} required for coupon`);
        }
        discountAmount =
          coupon.discountType === "PERCENTAGE"
            ? Math.round((subtotal * coupon.discountValue) / 100)
            : coupon.discountValue;
        if (coupon.maxDiscountAmount !== null && discountAmount > coupon.maxDiscountAmount) {
          discountAmount = coupon.maxDiscountAmount;
        }
        discountAmount = Math.min(discountAmount, subtotal);
        appliedCoupon = coupon.code;

        await tx.coupon.update({
          where: { id: coupon.id },
          data: { usedCount: { increment: 1 } },
        });
      }

      const shippingCost = allFreeDelivery ? 0 : baseShippingCost;
      const totalAmount = Math.max(0, subtotal - discountAmount + shippingCost);
      const orderNumber = `XRJ-${new Date().getFullYear()}-${crypto
        .randomBytes(3)
        .toString("hex")
        .toUpperCase()}`;

      const order = await tx.order.create({
        data: {
          orderNumber,
          userId: customer?.id ?? null,
          customerName: data.customerName,
          customerPhone: data.customerPhone,
          customerEmail: data.customerEmail || customer?.email || null,
          deliveryAddress: data.deliveryAddress,
          city: data.city,
          district: data.district,
          postalCode: data.postalCode || null,
          orderNotes: data.orderNotes || null,
          subtotal,
          discountAmount,
          couponCode: appliedCoupon,
          shippingCost,
          totalAmount,
          paymentMethod: data.paymentMethod,
          paymentStatus: "UNPAID",
          status: "PENDING",
          items: {
            create: preparedItems.map((i) => ({
              productId: i.productId,
              variantId: i.variantId,
              productName: i.productName,
              productSlug: i.productSlug,
              sku: i.sku,
              image: i.image,
              variantLabel: i.variantLabel,
              unitPrice: i.unitPrice,
              quantity: i.quantity,
              lineTotal: i.lineTotal,
            })),
          },
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: "PENDING",
              note: `Order placed via ${data.paymentMethod}`,
              changedBy: customer ? customer.email : "GUEST",
            },
          },
          payments: {
            create: {
              provider: data.paymentMethod,
              amount: totalAmount,
              currency: "BDT",
              status: data.paymentMethod === "COD" ? "PENDING" : "INITIATED",
            },
          },
        },
        include: { items: true, payments: true },
      });

      // Decrement inventory & log
      for (const item of preparedItems) {
        if (item.variantId) {
          const updatedVariant = await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { decrement: item.quantity } },
          });
          await tx.product.update({
            where: { id: item.productId },
            data: {
              stock: { decrement: item.quantity },
              salesCount: { increment: item.quantity },
            },
          });
          await tx.inventoryLog.create({
            data: {
              productId: item.productId,
              variantId: item.variantId,
              changeAmount: -item.quantity,
              previousStock: item.previousStock,
              newStock: updatedVariant.stock,
              reason: "ORDER",
              referenceId: order.orderNumber,
              createdBy: customer?.email || data.customerPhone,
            },
          });
        } else {
          const updatedProd = await tx.product.update({
            where: { id: item.productId },
            data: {
              stock: { decrement: item.quantity },
              salesCount: { increment: item.quantity },
              availability:
                item.previousStock - item.quantity <= 0 ? "OUT_OF_STOCK" : "IN_STOCK",
            },
          });
          await tx.inventoryLog.create({
            data: {
              productId: item.productId,
              changeAmount: -item.quantity,
              previousStock: item.previousStock,
              newStock: updatedProd.stock,
              reason: "ORDER",
              referenceId: order.orderNumber,
              createdBy: customer?.email || data.customerPhone,
            },
          });
        }
      }

      // Clear cart if not direct Buy Now
      if (!data.directItem && (cartOwner.userId || cartOwner.sessionToken)) {
        await tx.cartItem.deleteMany({
          where: cartOwner.userId
            ? { userId: cartOwner.userId }
            : { sessionToken: cartOwner.sessionToken! },
        });
      }

      return order;
    });

    // If online payment gateway selected, initiate real gateway session
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    if (data.paymentMethod === "SSLCOMMERZ") {
      const init = await initiateSSLCommerzPayment({
        orderNumber: result.orderNumber,
        amount: result.totalAmount,
        customerName: result.customerName,
        customerEmail: result.customerEmail || "customer@xorja.com",
        customerPhone: result.customerPhone,
        address: result.deliveryAddress,
        city: result.city,
        siteUrl,
      });
      if (!init.ok) {
        return NextResponse.json(
          { error: init.error, orderNumber: result.orderNumber },
          { status: 502 }
        );
      }
      if (init.transactionId && result.payments[0]) {
        await prisma.payment.update({
          where: { id: result.payments[0].id },
          data: { transactionId: init.transactionId, rawResponse: JSON.stringify(init.raw) },
        });
      }
      return NextResponse.json({
        order: result,
        redirectUrl: init.redirectUrl,
      });
    }

    if (data.paymentMethod === "BKASH") {
      const init = await initiateBkashPayment({
        orderNumber: result.orderNumber,
        amount: result.totalAmount,
        siteUrl,
      });
      if (!init.ok) {
        return NextResponse.json(
          { error: init.error, orderNumber: result.orderNumber },
          { status: 502 }
        );
      }
      if (init.transactionId && result.payments[0]) {
        await prisma.payment.update({
          where: { id: result.payments[0].id },
          data: { transactionId: init.transactionId, rawResponse: JSON.stringify(init.raw) },
        });
      }
      return NextResponse.json({
        order: result,
        redirectUrl: init.redirectUrl,
      });
    }

    return NextResponse.json({ order: result }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Checkout failed";
    console.error("POST /api/orders error:", err);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
