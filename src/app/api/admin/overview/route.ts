import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const [
      orders,
      totalCustomers,
      totalProducts,
      lowStockProducts,
      recentOrders,
      recentCustomers,
      bestSellingProducts,
    ] = await Promise.all([
      prisma.order.findMany({
        select: {
          id: true,
          totalAmount: true,
          status: true,
          createdAt: true,
        },
      }),
      prisma.user.count(),
      prisma.product.count(),
      prisma.product.findMany({
        where: { stock: { lte: 5 }, isPublished: true },
        include: { category: { select: { nameEn: true } } },
        orderBy: { stock: "asc" },
        take: 10,
      }),
      prisma.order.findMany({
        include: { items: true },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          isActive: true,
          createdAt: true,
          _count: { select: { orders: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 6,
      }),
      prisma.product.findMany({
        where: { salesCount: { gt: 0 } },
        include: {
          category: { select: { nameEn: true } },
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
        },
        orderBy: { salesCount: "desc" },
        take: 6,
      }),
    ]);

    const validRevenueStatuses = new Set([
      "PENDING",
      "CONFIRMED",
      "PROCESSING",
      "SHIPPED",
      "DELIVERED",
    ]);
    const totalRevenue = orders
      .filter((o) => validRevenueStatuses.has(o.status))
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const totalOrders = orders.length;
    const pendingOrders = orders.filter((o) => o.status === "PENDING").length;
    const completedOrders = orders.filter((o) => o.status === "DELIVERED").length;

    // Last 7 days sales overview from real orders
    const salesByDay = new Map<string, { date: string; revenue: number; orders: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      salesByDay.set(key, { date: key, revenue: 0, orders: 0 });
    }
    for (const o of orders) {
      const key = o.createdAt.toISOString().slice(0, 10);
      const bucket = salesByDay.get(key);
      if (bucket && validRevenueStatuses.has(o.status)) {
        bucket.revenue += o.totalAmount;
        bucket.orders += 1;
      }
    }

    return NextResponse.json({
      kpis: {
        totalRevenue,
        totalOrders,
        pendingOrders,
        completedOrders,
        totalCustomers,
        totalProducts,
        lowStockCount: lowStockProducts.length,
      },
      lowStockProducts,
      recentOrders,
      recentCustomers,
      bestSellingProducts,
      salesOverview: Array.from(salesByDay.values()),
    });
  } catch (err) {
    console.error("GET /api/admin/overview error:", err);
    return NextResponse.json({ error: "Failed to load dashboard overview" }, { status: 500 });
  }
}
