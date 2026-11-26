import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const orderNumber = req.nextUrl.searchParams.get("order") || "";
    const paymentID = req.nextUrl.searchParams.get("paymentID") || "";
    const status = req.nextUrl.searchParams.get("status") || "";
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

    const appKey = process.env.BKASH_APP_KEY;
    const appSecret = process.env.BKASH_APP_SECRET;
    const username = process.env.BKASH_USERNAME;
    const password = process.env.BKASH_PASSWORD;

    if (
      status === "success" &&
      paymentID &&
      orderNumber &&
      appKey &&
      appSecret &&
      username &&
      password
    ) {
      const baseUrl =
        process.env.BKASH_IS_LIVE === "true"
          ? "https://tokenized.pay.bka.sh/v1.2.0-beta"
          : "https://tokenized.sandbox.bka.sh/v1.2.0-beta";

      const tokenRes = await fetch(`${baseUrl}/tokenized/checkout/token/grant`, {
        method: "POST",
        headers: { "Content-Type": "application/json", username, password },
        body: JSON.stringify({ app_key: appKey, app_secret: appSecret }),
      });
      const tokenData = await tokenRes.json();

      if (tokenData?.id_token) {
        const execRes = await fetch(`${baseUrl}/tokenized/checkout/execute`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: tokenData.id_token,
            "X-APP-Key": appKey,
          },
          body: JSON.stringify({ paymentID }),
        });
        const execData = await execRes.json();

        if (execData?.transactionStatus === "Completed") {
          const order = await prisma.order.findUnique({ where: { orderNumber } });
          if (order) {
            await prisma.$transaction([
              prisma.order.update({
                where: { id: order.id },
                data: { paymentStatus: "PAID", status: "CONFIRMED" },
              }),
              prisma.payment.updateMany({
                where: { orderId: order.id, provider: "BKASH" },
                data: {
                  status: "VERIFIED",
                  transactionId: execData.trxID || paymentID,
                  verifiedAt: new Date(),
                  rawResponse: JSON.stringify(execData),
                },
              }),
              prisma.orderStatusHistory.create({
                data: {
                  orderId: order.id,
                  fromStatus: order.status,
                  toStatus: "CONFIRMED",
                  note: `bKash payment verified (${execData.trxID || paymentID})`,
                  changedBy: "BKASH",
                },
              }),
            ]);
            return NextResponse.redirect(
              `${siteUrl}/checkout/success?order=${encodeURIComponent(orderNumber)}`
            );
          }
        }
      }
    }

    return NextResponse.redirect(
      `${siteUrl}/checkout?paymentError=1&order=${encodeURIComponent(orderNumber)}`
    );
  } catch (err) {
    console.error("bKash callback error:", err);
    return NextResponse.json({ error: "bKash callback failed" }, { status: 500 });
  }
}
