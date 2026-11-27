import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin, recordAuditLog, verifySameOriginRequest } from "@/lib/auth";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [products, logs] = await Promise.all([
    prisma.product.findMany({
      include: { category: { select: { nameEn: true } } },
      orderBy: [{ stock: "asc" }, { nameEn: "asc" }],
    }),
    prisma.inventoryLog.findMany({
      include: { product: { select: { nameEn: true, name: true, sku: true } } },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
  ]);

  return NextResponse.json({ products, logs });
}

export async function POST(req: NextRequest) {
  if (!(await verifySameOriginRequest())) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { productId, adjustment, reason } = await req.json();
    const delta = Number(adjustment);
    if (!productId || Number.isNaN(delta) || delta === 0) {
      return NextResponse.json({ error: "Valid productId and non-zero adjustment required" }, { status: 400 });
    }

    const prod = await prisma.product.findUnique({ where: { id: productId } });
    if (!prod) return NextResponse.json({ error: "Product not found" }, { status: 404 });

    const newStock = Math.max(0, prod.stock + delta);
    const updated = await prisma.$transaction(async (tx) => {
      const p = await tx.product.update({
        where: { id: productId },
        data: {
          stock: newStock,
          availability: newStock > 0 ? "IN_STOCK" : "OUT_OF_STOCK",
        },
      });
      await tx.inventoryLog.create({
        data: {
          productId,
          changeAmount: newStock - prod.stock,
          previousStock: prod.stock,
          newStock,
          reason: reason || "MANUAL_ADJUSTMENT",
          createdBy: admin.email,
        },
      });
      return p;
    });

    await recordAuditLog({
      actorType: "ADMIN",
      actorId: admin.id,
      actorEmail: admin.email,
      action: "INVENTORY_ADJUSTED",
      entityType: "Product",
      entityId: productId,
      details: { previousStock: prod.stock, newStock, reason },
    });

    return NextResponse.json({ product: updated });
  } catch (err) {
    console.error("POST /api/admin/inventory error:", err);
    return NextResponse.json({ error: "Failed to adjust inventory" }, { status: 500 });
  }
}
