import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin, recordAuditLog, verifySameOriginRequest } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = {};
  if (q) {
    where.OR = [
      { name: { contains: q } },
      { email: { contains: q } },
      { phone: { contains: q } },
    ];
  }

  const customers = await prisma.user.findMany({
    where,
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      isActive: true,
      createdAt: true,
      orders: {
        select: { id: true, orderNumber: true, totalAmount: true, status: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      },
      addresses: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ customers });
}

export async function PATCH(req: NextRequest) {
  if (!(await verifySameOriginRequest())) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  if (!body.id) return NextResponse.json({ error: "Customer id required" }, { status: 400 });

  const updated = await prisma.user.update({
    where: { id: body.id },
    data: { isActive: Boolean(body.isActive) },
    select: { id: true, name: true, email: true, isActive: true },
  });

  await recordAuditLog({
    actorType: "ADMIN",
    actorId: admin.id,
    actorEmail: admin.email,
    action: "CUSTOMER_STATUS_UPDATED",
    entityType: "User",
    entityId: updated.id,
    details: { isActive: updated.isActive },
  });

  return NextResponse.json({ customer: updated });
}
