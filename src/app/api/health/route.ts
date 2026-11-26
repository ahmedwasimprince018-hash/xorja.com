import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const productCount = await prisma.product.count();
    return NextResponse.json({
      status: "ok",
      brand: "XORJA",
      database: "connected",
      productCount,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { status: "error", message: "Database connection failed", detail: String(err) },
      { status: 500 }
    );
  }
}
