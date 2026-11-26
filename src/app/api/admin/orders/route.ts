import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  const status = req.nextUrl.searchParams.get("status") || "";
  const exportType = req.nextUrl.searchParams.get("export") || "";

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = {};
  if (q) {
    where.OR = [
      { orderNumber: { contains: q } },
      { customerName: { contains: q } },
      { customerPhone: { contains: q } },
      { customerEmail: { contains: q } },
    ];
  }
  if (status && status !== "ALL") {
    where.status = status;
  }

  const orders = await prisma.order.findMany({
    where,
    include: {
      items: true,
      statusHistory: { orderBy: { createdAt: "asc" } },
      payments: true,
    },
    orderBy: { createdAt: "desc" },
  });

  if (exportType === "csv") {
    const header = [
      "OrderNumber",
      "Date",
      "Customer",
      "Phone",
      "District",
      "Status",
      "PaymentMethod",
      "PaymentStatus",
      "Subtotal",
      "Discount",
      "Shipping",
      "Total",
    ];
    const rows = orders.map((o) => [
      o.orderNumber,
      o.createdAt.toISOString(),
      `"${o.customerName.replace(/"/g, '""')}"`,
      o.customerPhone,
      `"${o.district}"`,
      o.status,
      o.paymentMethod,
      o.paymentStatus,
      o.subtotal,
      o.discountAmount,
      o.shippingCost,
      o.totalAmount,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="xorja-orders.csv"',
      },
    });
  }

  return NextResponse.json({ orders });
}
