import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const reportType = req.nextUrl.searchParams.get("type") || "sales";
  const format = req.nextUrl.searchParams.get("format") || "json";

  const [orders, products, customers, coupons] = await Promise.all([
    prisma.order.findMany({ include: { items: true }, orderBy: { createdAt: "desc" } }),
    prisma.product.findMany({ include: { category: true }, orderBy: { salesCount: "desc" } }),
    prisma.user.findMany({
      include: { _count: { select: { orders: true } }, orders: { select: { totalAmount: true, status: true } } },
    }),
    prisma.coupon.findMany({ orderBy: { usedCount: "desc" } }),
  ]);

  const activeOrders = orders.filter((o) => !["CANCELLED", "RETURNED", "REFUNDED"].includes(o.status));
  const summary = {
    totalRevenue: activeOrders.reduce((s, o) => s + o.totalAmount, 0),
    totalSubtotal: activeOrders.reduce((s, o) => s + o.subtotal, 0),
    totalDiscounts: activeOrders.reduce((s, o) => s + o.discountAmount, 0),
    totalShipping: activeOrders.reduce((s, o) => s + o.shippingCost, 0),
    totalOrders: orders.length,
    deliveredOrders: orders.filter((o) => o.status === "DELIVERED").length,
    cancelledOrders: orders.filter((o) => o.status === "CANCELLED").length,
    totalProducts: products.length,
    lowStockCount: products.filter((p) => p.stock <= p.lowStockThreshold).length,
    totalCustomers: customers.length,
  };

  if (format === "csv") {
    let csv = "";
    if (reportType === "inventory") {
      csv = ["SKU,Product,Category,Stock,Threshold,Status"]
        .concat(
          products.map(
            (p) =>
              `${p.sku},"${(p.nameEn || p.name).replace(/"/g, '""')}","${p.category.nameEn}",${p.stock},${p.lowStockThreshold},${p.availability}`
          )
        )
        .join("\n");
    } else if (reportType === "customers") {
      csv = ["Name,Email,Phone,Orders,TotalSpent,Joined"]
        .concat(
          customers.map((c) => {
            const spent = c.orders
              .filter((o) => !["CANCELLED", "RETURNED", "REFUNDED"].includes(o.status))
              .reduce((s, o) => s + o.totalAmount, 0);
            return `"${c.name.replace(/"/g, '""')}",${c.email},${c.phone || ""},${c._count.orders},${spent},${c.createdAt.toISOString()}`;
          })
        )
        .join("\n");
    } else if (reportType === "discounts") {
      csv = ["Code,Type,Value,UsedCount,Limit,Active"]
        .concat(
          coupons.map(
            (c) => `${c.code},${c.discountType},${c.discountValue},${c.usedCount},${c.usageLimit ?? ""},${c.isActive}`
          )
        )
        .join("\n");
    } else {
      csv = ["OrderNumber,Date,Customer,Status,PaymentStatus,Subtotal,Discount,Shipping,Total"]
        .concat(
          orders.map(
            (o) =>
              `${o.orderNumber},${o.createdAt.toISOString()},"${o.customerName.replace(/"/g, '""')}",${o.status},${o.paymentStatus},${o.subtotal},${o.discountAmount},${o.shippingCost},${o.totalAmount}`
          )
        )
        .join("\n");
    }

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="xorja-${reportType}-report.csv"`,
      },
    });
  }

  return NextResponse.json({
    summary,
    orders: orders.slice(0, 50),
    products: products.slice(0, 50),
    customers: customers.slice(0, 50),
    coupons,
  });
}
