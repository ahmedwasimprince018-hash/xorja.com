import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin, recordAuditLog, verifySameOriginRequest } from "@/lib/auth";

const VALID_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "RETURNED",
  "REFUNDED",
];

const VALID_PAYMENT_STATUSES = ["UNPAID", "PENDING", "PAID", "FAILED", "REFUNDED"];

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await verifySameOriginRequest())) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: true,
      payments: true,
      statusHistory: { orderBy: { createdAt: "asc" } },
      user: { select: { id: true, name: true, email: true, phone: true } },
    },
  });
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  return NextResponse.json({ order });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await verifySameOriginRequest())) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const existing = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!existing) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    const body = await req.json();
    const nextStatus = body.status ? String(body.status) : existing.status;
    const nextPaymentStatus = body.paymentStatus
      ? String(body.paymentStatus)
      : existing.paymentStatus;

    if (!VALID_STATUSES.includes(nextStatus)) {
      return NextResponse.json({ error: "Invalid order status" }, { status: 400 });
    }
    if (!VALID_PAYMENT_STATUSES.includes(nextPaymentStatus)) {
      return NextResponse.json({ error: "Invalid payment status" }, { status: 400 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const ord = await tx.order.update({
        where: { id },
        data: {
          status: nextStatus,
          paymentStatus: nextPaymentStatus,
          ...(body.trackingNumber !== undefined
            ? { trackingNumber: body.trackingNumber || null }
            : {}),
          ...(body.courierName !== undefined
            ? { courierName: body.courierName || null }
            : {}),
        },
        include: {
          items: true,
          payments: true,
          statusHistory: { orderBy: { createdAt: "asc" } },
        },
      });

      if (nextStatus !== existing.status || body.note) {
        await tx.orderStatusHistory.create({
          data: {
            orderId: id,
            fromStatus: existing.status,
            toStatus: nextStatus,
            note:
              body.note ||
              (body.trackingNumber
                ? `Updated to ${nextStatus} (Tracking: ${body.trackingNumber})`
                : `Status updated from ${existing.status} to ${nextStatus}`),
            changedBy: admin.email,
          },
        });
      }

      // Restore stock if moving from active state to CANCELLED/RETURNED
      const restoreTarget = new Set(["CANCELLED", "RETURNED"]);
      if (!restoreTarget.has(existing.status) && restoreTarget.has(nextStatus)) {
        for (const item of existing.items) {
          if (!item.productId) continue;
          const prod = await tx.product.findUnique({ where: { id: item.productId } });
          if (prod) {
            const updatedProd = await tx.product.update({
              where: { id: prod.id },
              data: {
                stock: { increment: item.quantity },
                availability: "IN_STOCK",
              },
            });
            if (item.variantId) {
              await tx.productVariant.updateMany({
                where: { id: item.variantId },
                data: { stock: { increment: item.quantity } },
              });
            }
            await tx.inventoryLog.create({
              data: {
                productId: prod.id,
                variantId: item.variantId,
                changeAmount: item.quantity,
                previousStock: prod.stock,
                newStock: updatedProd.stock,
                reason: nextStatus === "CANCELLED" ? "CANCEL" : "RETURN",
                referenceId: existing.orderNumber,
                createdBy: admin.email,
              },
            });
          }
        }
      }

      return ord;
    });

    await recordAuditLog({
      actorType: "ADMIN",
      actorId: admin.id,
      actorEmail: admin.email,
      action: "ORDER_UPDATED",
      entityType: "Order",
      entityId: id,
      details: {
        orderNumber: existing.orderNumber,
        fromStatus: existing.status,
        toStatus: nextStatus,
        paymentStatus: nextPaymentStatus,
      },
    });

    const refreshed = await prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
        payments: true,
        statusHistory: { orderBy: { createdAt: "asc" } },
      },
    });

    return NextResponse.json({ order: refreshed || updated });
  } catch (err) {
    console.error("PATCH /api/admin/orders/[id] error:", err);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
