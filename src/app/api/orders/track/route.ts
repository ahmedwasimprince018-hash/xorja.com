import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const orderNumber = req.nextUrl.searchParams.get("orderNumber")?.trim().toUpperCase();
    const phone = req.nextUrl.searchParams.get("phone")?.trim();

    if (!orderNumber || !phone) {
      return NextResponse.json(
        { error: "Both Order Number and Phone Number are required to track an order." },
        { status: 400 }
      );
    }

    const normalizedPhone = phone.replace(/^\+?88/, "");
    const order = await prisma.order.findFirst({
      where: {
        orderNumber,
        OR: [
          { customerPhone: phone },
          { customerPhone: normalizedPhone },
          { customerPhone: { endsWith: normalizedPhone.slice(-8) } },
        ],
      },
      select: {
        orderNumber: true,
        status: true,
        paymentMethod: true,
        paymentStatus: true,
        trackingNumber: true,
        courierName: true,
        subtotal: true,
        discountAmount: true,
        shippingCost: true,
        totalAmount: true,
        city: true,
        district: true,
        createdAt: true,
        updatedAt: true,
        items: {
          select: {
            id: true,
            productName: true,
            productSlug: true,
            variantLabel: true,
            image: true,
            unitPrice: true,
            quantity: true,
            lineTotal: true,
          },
        },
        statusHistory: {
          orderBy: { createdAt: "asc" },
          select: {
            toStatus: true,
            note: true,
            createdAt: true,
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json(
        { error: "No matching order found for that order number and phone number." },
        { status: 404 }
      );
    }

    return NextResponse.json({ order });
  } catch (err) {
    console.error("GET /api/orders/track error:", err);
    return NextResponse.json({ error: "Failed to track order" }, { status: 500 });
  }
}
