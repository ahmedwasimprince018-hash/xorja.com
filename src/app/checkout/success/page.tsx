import React from "react";
import Link from "next/link";
import { CheckCircle2, PackageCheck, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { StoreShell } from "@/components/StoreShell";
import { formatPrice } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const sp = await searchParams;
  const orderNumber = sp.order?.trim();
  const order = orderNumber
    ? await prisma.order.findUnique({
        where: { orderNumber },
        include: { items: true },
      })
    : null;

  return (
    <StoreShell>
      <div className="container-xorja py-14 max-w-2xl">
        <div className="rounded-2xl border border-[#E6E0D8] bg-white p-8 text-center shadow-sm">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-[#8B4513]">
            Order Confirmed
          </p>
          <h1 className="mt-1 text-3xl font-bold text-[#141413]">
            Thank You for Shopping with XORJA
          </h1>
          {order ? (
            <>
              <p className="mt-2 text-sm text-[#68635D]">
                Order Reference:{" "}
                <span className="font-bold text-[#141413]">{order.orderNumber}</span>
              </p>

              <div className="mt-6 rounded-xl bg-[#FAF9F6] border border-[#E6E0D8] p-5 text-left text-xs space-y-3">
                <div className="flex justify-between">
                  <span className="text-[#68635D]">Customer</span>
                  <span className="font-semibold text-[#141413]">
                    {order.customerName} ({order.customerPhone})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#68635D]">Delivery Address</span>
                  <span className="font-semibold text-[#141413] text-right max-w-xs">
                    {order.deliveryAddress}, {order.city}, {order.district}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#68635D]">Payment</span>
                  <span className="font-semibold text-[#141413]">
                    {order.paymentMethod} ({order.paymentStatus})
                  </span>
                </div>
                <div className="border-t border-[#E6E0D8] pt-3 space-y-1.5">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex justify-between">
                      <span>
                        {item.productName} × {item.quantity}
                      </span>
                      <span className="font-semibold">{formatPrice(item.lineTotal)}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-[#E6E0D8] pt-3 flex justify-between text-sm font-bold text-[#141413]">
                  <span>Total Payable</span>
                  <span>{formatPrice(order.totalAmount)}</span>
                </div>
              </div>
            </>
          ) : (
            <p className="mt-2 text-sm text-[#68635D]">
              Your order has been received. You can track its progress anytime using your order number and phone number.
            </p>
          )}

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href={order ? `/track-order?order=${encodeURIComponent(order.orderNumber)}` : "/track-order"}
              className="inline-flex items-center gap-2 rounded-full bg-[#141413] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#8B4513] transition"
            >
              <PackageCheck className="h-4 w-4" />
              Track Order
            </Link>
            <Link
              href="/products"
              className="inline-flex items-center gap-2 rounded-full border border-[#E6E0D8] bg-white px-6 py-2.5 text-xs font-semibold text-[#141413] hover:border-[#141413] transition"
            >
              Continue Shopping <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </StoreShell>
  );
}
