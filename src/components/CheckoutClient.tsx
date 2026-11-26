"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, Tag, Truck, CreditCard, Lock } from "lucide-react";
import { useStore } from "./StoreProvider";
import { formatPrice } from "@/lib/format";
import type { GatewayCapabilities } from "@/lib/payments";

const BD_DISTRICTS = [
  "Dhaka",
  "Chattogram",
  "Gazipur",
  "Narayanganj",
  "Sylhet",
  "Rajshahi",
  "Khulna",
  "Barishal",
  "Rangpur",
  "Mymensingh",
  "Cumilla",
  "Bogura",
  "Cox's Bazar",
  "Other",
];

function CheckoutInner({
  paymentCapabilities,
}: {
  paymentCapabilities: GatewayCapabilities[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const buyNowProductId = searchParams.get("buyNow");
  const buyNowVariantId = searchParams.get("variant");
  const buyNowQty = Math.max(1, Number(searchParams.get("qty") || "1"));
  const paymentError = searchParams.get("paymentError");

  const { cart, customer, settings, refreshCart, showToast } = useStore();

  const [directItem, setDirectItem] = useState<{
    productId: string;
    variantId: string | null;
    name: string;
    variantLabel: string | null;
    image: string;
    unitPrice: number;
    quantity: number;
    freeDelivery: boolean;
  } | null>(null);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [city, setCity] = useState("Dhaka");
  const [district, setDistrict] = useState("Dhaka");
  const [postalCode, setPostalCode] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "SSLCOMMERZ" | "BKASH" | "NAGAD">("COD");

  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number } | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(
    paymentError ? "Online payment was not completed. You can retry or place Cash on Delivery." : ""
  );

  // Prefill from logged-in customer & saved default address
  useEffect(() => {
    if (customer) {
      setCustomerName((prev) => prev || customer.name);
      setCustomerEmail((prev) => prev || customer.email);
      setCustomerPhone((prev) => prev || customer.phone || "");
      fetch("/api/account/addresses")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          const def = d?.addresses?.[0];
          if (def) {
            setDeliveryAddress((prev) => prev || def.addressLine);
            setCity(def.city || "Dhaka");
            setDistrict(def.district || "Dhaka");
            setPostalCode(def.postalCode || "");
          }
        })
        .catch(() => {});
    }
  }, [customer]);

  // Load Buy Now item if present
  useEffect(() => {
    if (!buyNowProductId) return;
    fetch(`/api/products?limit=100`)
      .then((r) => r.json())
      .then((d) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const prod = (d.products || []).find((p: any) => p.id === buyNowProductId);
        if (prod) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const variant = (prod.variants || []).find((v: any) => v.id === buyNowVariantId) || null;
          const unitPrice =
            variant?.price && variant.price > 0
              ? variant.price
              : prod.salePrice !== null && prod.salePrice > 0
              ? prod.salePrice
              : prod.regularPrice;
          setDirectItem({
            productId: prod.id,
            variantId: variant?.id || null,
            name: prod.nameEn || prod.name,
            variantLabel: variant?.name || null,
            image: variant?.image || prod.images?.[0]?.url || "/uploads/xorja/xorja-logo.jpg",
            unitPrice,
            quantity: buyNowQty,
            freeDelivery: prod.freeDelivery,
          });
        }
      })
      .catch(() => {});
  }, [buyNowProductId, buyNowVariantId, buyNowQty]);

  const items = directItem
    ? [
        {
          id: "direct",
          name: directItem.name,
          variantLabel: directItem.variantLabel,
          image: directItem.image,
          unitPrice: directItem.unitPrice,
          quantity: directItem.quantity,
          lineTotal: directItem.unitPrice * directItem.quantity,
          freeDelivery: directItem.freeDelivery,
        },
      ]
    : cart.items;

  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  const allFreeDelivery = items.length > 0 && items.every((i) => i.freeDelivery);
  const isDhaka =
    district.trim().toLowerCase() === "dhaka" || city.trim().toLowerCase() === "dhaka";
  const shippingCost = allFreeDelivery
    ? 0
    : isDhaka
    ? settings.deliveryDhakaCost
    : settings.deliveryOutsideDhakaCost;
  const discountAmount = appliedCoupon?.discountAmount || 0;
  const grandTotal = Math.max(0, subtotal - discountAmount + shippingCost);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponCode.trim(), subtotal }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Invalid coupon", "error");
      } else {
        setAppliedCoupon({ code: data.code, discountAmount: data.discountAmount });
        showToast(`Coupon ${data.code} applied!`);
      }
    } catch {
      showToast("Failed to validate coupon", "error");
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          deliveryAddress,
          city,
          district,
          postalCode,
          orderNotes,
          couponCode: appliedCoupon?.code || "",
          paymentMethod,
          ...(directItem
            ? {
                directItem: {
                  productId: directItem.productId,
                  variantId: directItem.variantId,
                  quantity: directItem.quantity,
                },
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not place order. Please review your details.");
        setSubmitting(false);
        return;
      }

      await refreshCart();
      if (data.redirectUrl) {
        window.location.href = data.redirectUrl;
        return;
      }
      router.push(`/checkout/success?order=${encodeURIComponent(data.order.orderNumber)}`);
    } catch {
      setErrorMsg("Network error while placing order.");
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="container-xorja py-16 text-center">
        <h1 className="text-2xl font-bold text-[#141413]">Your checkout bag is empty</h1>
        <p className="mt-2 text-xs text-[#68635D]">Add products to your bag before checking out.</p>
        <Link
          href="/products"
          className="mt-6 inline-block rounded-full bg-[#141413] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#8B4513]"
        >
          Browse Catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="container-xorja py-10">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B4513]">
          XORJA Checkout
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#141413]">
          Complete Your Order
        </h1>
      </div>

      {errorMsg && (
        <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid gap-8 lg:grid-cols-12">
        {/* Left: Shipping & Payment */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-[#E6E0D8] bg-white p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#141413] flex items-center gap-2">
              <Truck className="h-5 w-5 text-[#8B4513]" />
              Delivery Information
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Full Name *
                </label>
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Tanvir Ahmed"
                  className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Phone Number (Bangladesh) *
                </label>
                <input
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">
                Email Address (for order updates)
              </label>
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">
                Full Delivery Address *
              </label>
              <textarea
                required
                rows={2}
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="House, Road, Block, Area"
                className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  District *
                </label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full rounded-lg border border-[#E6E0D8] bg-white px-3 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
                >
                  {BD_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  City / Thana *
                </label>
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Dhanmondi"
                  className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Postal Code
                </label>
                <input
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="e.g. 1205"
                  className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">
                Order Notes (Optional)
              </label>
              <input
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Delivery instructions, preferred time, etc."
                className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
              />
            </div>
          </div>

          {/* Payment Options */}
          <div className="rounded-2xl border border-[#E6E0D8] bg-white p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#141413] flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-[#8B4513]" />
              Payment Method
            </h2>

            <div className="space-y-3">
              {paymentCapabilities.map((gw) => {
                const disabled = gw.id !== "COD" && !gw.configured;
                return (
                  <label
                    key={gw.id}
                    className={`flex items-start gap-3 rounded-xl border p-4 transition ${
                      disabled
                        ? "border-[#E6E0D8] bg-[#FAF9F6] opacity-60 cursor-not-allowed"
                        : paymentMethod === gw.id
                        ? "border-[#8B4513] bg-[#F3EFE9]/50 cursor-pointer"
                        : "border-[#E6E0D8] hover:border-[#8B4513] cursor-pointer"
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={gw.id}
                      disabled={disabled}
                      checked={paymentMethod === gw.id}
                      onChange={() => setPaymentMethod(gw.id)}
                      className="mt-1 accent-[#8B4513]"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#141413]">{gw.label}</span>
                        {disabled ? (
                          <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-[10px] font-medium text-stone-700">
                            Requires Merchant Credentials
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                            Available
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[#68635D]">{gw.description}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-5">
          <div className="rounded-2xl border border-[#E6E0D8] bg-white p-6 space-y-5 sticky top-24">
            <h2 className="text-lg font-bold text-[#141413]">Order Summary</h2>

            <ul className="divide-y divide-[#F3EFE9] max-h-72 overflow-y-auto pr-1">
              {items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="h-12 w-12 rounded-lg object-cover border border-[#E6E0D8]"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#141413] truncate">{item.name}</p>
                      <p className="text-[11px] text-[#68635D]">
                        Qty: {item.quantity} {item.variantLabel ? `• ${item.variantLabel}` : ""}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#141413] shrink-0">
                    {formatPrice(item.lineTotal, settings.currency, settings.currencySymbol)}
                  </span>
                </li>
              ))}
            </ul>

            {/* Coupon */}
            <div className="flex gap-2 border-t border-[#E6E0D8] pt-4">
              <div className="relative flex-1">
                <Tag className="absolute left-3 top-2.5 h-4 w-4 text-[#68635D]" />
                <input
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="Promo / Coupon Code"
                  className="w-full rounded-full border border-[#E6E0D8] pl-9 pr-3 py-2 text-xs focus:border-[#8B4513] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleApplyCoupon}
                className="rounded-full border border-[#141413] px-4 py-2 text-xs font-semibold text-[#141413] hover:bg-[#141413] hover:text-white transition cursor-pointer"
              >
                Apply
              </button>
            </div>

            <div className="space-y-2 border-t border-[#E6E0D8] pt-4 text-sm">
              <div className="flex justify-between">
                <span className="text-[#68635D]">Subtotal</span>
                <span className="font-semibold">
                  {formatPrice(subtotal, settings.currency, settings.currencySymbol)}
                </span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount ({appliedCoupon?.code})</span>
                  <span>
                    -{formatPrice(discountAmount, settings.currency, settings.currencySymbol)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#68635D]">
                  Delivery Charge ({isDhaka ? "Inside Dhaka" : "Outside Dhaka"})
                </span>
                <span className="font-semibold">
                  {shippingCost === 0
                    ? "Free"
                    : formatPrice(shippingCost, settings.currency, settings.currencySymbol)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E6E0D8] pt-3 text-base font-bold text-[#141413]">
                <span>Grand Total</span>
                <span>
                  {formatPrice(grandTotal, settings.currency, settings.currencySymbol)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#141413] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#8B4513] transition disabled:opacity-50 cursor-pointer"
            >
              <Lock className="h-4 w-4" />
              {submitting ? "Placing Order..." : "Confirm & Place Order"}
            </button>

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#68635D]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#8B4513]" />
              Secure order verification • Support: {settings.phone}
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}

export function CheckoutClient({
  paymentCapabilities,
}: {
  paymentCapabilities: GatewayCapabilities[];
}) {
  return (
    <Suspense fallback={<div className="container-xorja py-12 text-sm">Loading checkout...</div>}>
      <CheckoutInner paymentCapabilities={paymentCapabilities} />
    </Suspense>
  );
}
