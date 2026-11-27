import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin, recordAuditLog, verifySameOriginRequest } from "@/lib/auth";
import { getStoreSettings } from "@/lib/settings";
import { getPaymentGatewayCapabilities } from "@/lib/payments";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const settings = await getStoreSettings();
  return NextResponse.json({
    settings,
    paymentCapabilities: getPaymentGatewayCapabilities(),
  });
}

export async function PATCH(req: NextRequest) {
  if (!(await verifySameOriginRequest())) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const current = await getStoreSettings();
    const incoming = await req.json();
    const merged = {
      ...current,
      ...incoming,
      paymentMethods: {
        ...current.paymentMethods,
        ...(incoming.paymentMethods || {}),
      },
    };

    await prisma.siteSetting.upsert({
      where: { key: "store_config" },
      update: { value: JSON.stringify(merged) },
      create: { key: "store_config", value: JSON.stringify(merged) },
    });

    await recordAuditLog({
      actorType: "ADMIN",
      actorId: admin.id,
      actorEmail: admin.email,
      action: "SETTINGS_UPDATED",
      entityType: "SiteSetting",
      entityId: "store_config",
    });

    return NextResponse.json({ settings: merged });
  } catch (err) {
    console.error("PATCH /api/admin/settings error:", err);
    return NextResponse.json({ error: "Failed to save settings" }, { status: 500 });
  }
}
