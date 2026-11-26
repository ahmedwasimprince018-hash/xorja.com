import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStoreSettings } from "@/lib/settings";
import { getPaymentGatewayCapabilities } from "@/lib/payments";

export async function GET() {
  try {
    const [settings, shippingMethods, banners] = await Promise.all([
      getStoreSettings(),
      prisma.shippingMethod.findMany({ where: { isActive: true }, orderBy: { cost: "asc" } }),
      prisma.banner.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    ]);

    return NextResponse.json({
      settings,
      shippingMethods,
      banners,
      paymentCapabilities: getPaymentGatewayCapabilities(),
    });
  } catch (err) {
    console.error("GET /api/settings error:", err);
    return NextResponse.json({ error: "Failed to load settings" }, { status: 500 });
  }
}
