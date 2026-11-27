import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin, recordAuditLog, verifySameOriginRequest } from "@/lib/auth";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ coupons });
}

export async function POST(req: NextRequest) {
  if (!(await verifySameOriginRequest())) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const b = await req.json();
    const code = String(b.code || "").trim().toUpperCase();
    if (!code || !b.discountValue) {
      return NextResponse.json({ error: "Coupon code and discount value required" }, { status: 400 });
    }

    const coupon = await prisma.coupon.create({
      data: {
        code,
        description: String(b.description || ""),
        discountType: b.discountType === "FIXED" ? "FIXED" : "PERCENTAGE",
        discountValue: Number(b.discountValue),
        minOrderAmount: Number(b.minOrderAmount || 0),
        maxDiscountAmount: b.maxDiscountAmount ? Number(b.maxDiscountAmount) : null,
        usageLimit: b.usageLimit ? Number(b.usageLimit) : null,
        expiresAt: b.expiresAt ? new Date(b.expiresAt) : null,
        isActive: b.isActive !== false,
      },
    });

    await recordAuditLog({
      actorType: "ADMIN",
      actorId: admin.id,
      actorEmail: admin.email,
      action: "COUPON_CREATED",
      entityType: "Coupon",
      entityId: coupon.id,
      details: { code: coupon.code },
    });

    return NextResponse.json({ coupon }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create coupon" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  if (!(await verifySameOriginRequest())) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const b = await req.json();
  if (!b.id) return NextResponse.json({ error: "Coupon id required" }, { status: 400 });

  const coupon = await prisma.coupon.update({
    where: { id: b.id },
    data: {
      ...(b.isActive !== undefined ? { isActive: Boolean(b.isActive) } : {}),
      ...(b.description !== undefined ? { description: String(b.description) } : {}),
      ...(b.discountValue !== undefined ? { discountValue: Number(b.discountValue) } : {}),
    },
  });
  return NextResponse.json({ coupon });
}

export async function DELETE(req: NextRequest) {
  if (!(await verifySameOriginRequest())) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Coupon id required" }, { status: 400 });

  await prisma.coupon.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
