import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifySSLCommerzTransaction } from "@/lib/payments";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const valId = String(formData.get("val_id") || "");
    const tranId = String(formData.get("tran_id") || "");
    if (!valId || !tranId) {
      return NextResponse.json({ error: "Missing val_id or tran_id" }, { status: 400 });
    }

    const check = await verifySSLCommerzTransaction(valId);
    if (!check.verified) {
      return NextResponse.json({ error: "Transaction verification failed" }, { status: 400 });
    }

    const payment = await prisma.payment.findUnique({ where: { transactionId: tranId } });
    if (payment) {
      await prisma.$transaction([
        prisma.payment.update({
          where: { id: payment.id },
          data: {
            status: "VERIFIED",
            verifiedAt: new Date(),
            rawResponse: JSON.stringify(check.data),
          },
        }),
        prisma.order.update({
          where: { id: payment.orderId },
          data: { paymentStatus: "PAID", status: "CONFIRMED" },
        }),
      ]);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("SSLCommerz IPN error:", err);
    return NextResponse.json({ error: "IPN error" }, { status: 500 });
  }
}
