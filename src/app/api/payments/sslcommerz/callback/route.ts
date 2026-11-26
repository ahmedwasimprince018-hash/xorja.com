import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifySSLCommerzTransaction } from "@/lib/payments";

export async function POST(req: NextRequest) {
  try {
    const orderNumber = req.nextUrl.searchParams.get("order") || "";
    const statusParam = req.nextUrl.searchParams.get("status") || "fail";
    const formData = await req.formData();
    const valId = String(formData.get("val_id") || "");
    const tranId = String(formData.get("tran_id") || "");

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

    if (statusParam === "success" && valId && orderNumber) {
      const check = await verifySSLCommerzTransaction(valId);
      if (check.verified) {
        const order = await prisma.order.findUnique({ where: { orderNumber } });
        if (order) {
          await prisma.$transaction([
            prisma.order.update({
              where: { id: order.id },
              data: { paymentStatus: "PAID", status: "CONFIRMED" },
            }),
            prisma.payment.updateMany({
              where: { orderId: order.id, provider: "SSLCOMMERZ" },
              data: {
                status: "VERIFIED",
                transactionId: tranId || undefined,
                verifiedAt: new Date(),
                rawResponse: JSON.stringify(check.data),
              },
            }),
            prisma.orderStatusHistory.create({
              data: {
                orderId: order.id,
                fromStatus: order.status,
                toStatus: "CONFIRMED",
                note: `SSLCommerz payment verified (${valId})`,
                changedBy: "SSLCOMMERZ",
              },
            }),
          ]);
          return NextResponse.redirect(
            `${siteUrl}/checkout/success?order=${encodeURIComponent(orderNumber)}`
          );
        }
      }
    }

    if (orderNumber) {
      await prisma.order.updateMany({
        where: { orderNumber },
        data: { paymentStatus: "FAILED" },
      });
    }

    return NextResponse.redirect(
      `${siteUrl}/checkout?paymentError=1&order=${encodeURIComponent(orderNumber)}`
    );
  } catch (err) {
    console.error("SSLCommerz callback error:", err);
    return NextResponse.json({ error: "Payment callback processing failed" }, { status: 500 });
  }
}
