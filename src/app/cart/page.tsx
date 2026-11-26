"use client";

import React from "react";
import Link from "next/link";
import { Minus, Plus, Trash2, ShoppingBag, ArrowRight } from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { formatPrice } from "@/lib/format";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { CartDrawer } from "@/components/CartDrawer";

export default function CartPage() {
  const { cart, updateCartQty, removeCartItem, settings } = useStore();
  const [categories, setCategories] = React.useState<
    Array<{ id: string; name: string; nameEn: string; slug: string }>
  >([]);

  React.useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => setCategories(d.categories || []))
      .catch(() => {});
  }, []);

  return (
    <>
      <SiteHeader categories={categories} />
      <main className="flex-1 container-xorja py-10">
        <h1 className="text-3xl font-bold tracking-tight text-[#141413]">Shopping Bag</h1>
        <p className="mt-1 text-xs text-[#68635D]">
          Review your items before proceeding to checkout.
        </p>

        {cart.items.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-[#E6E0D8] bg-white p-12 text-center">
            <ShoppingBag className="mx-auto h-10 w-10 text-[#8B4513]" />
            <h2 className="mt-3 text-lg font-semibold text-[#141413]">Your cart is empty</h2>
            <p className="mt-1 text-xs text-[#68635D]">
              Discover XORJA leather wallets, minimalist shirts, and everyday essentials.
            </p>
            <Link
              href="/products"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#141413] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#8B4513] transition"
            >
              Continue Shopping <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8 space-y-3">
              {cart.items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[#E6E0D8] bg-white p-4"
                >
                  <div className="flex items-center gap-4">
                    <Link
                      href={`/products/${item.slug}`}
                      className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-[#E6E0D8] bg-[#FAF9F6]"
                    >
                      <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                    </Link>
                    <div>
                      <Link
                        href={`/products/${item.slug}`}
                        className="text-sm font-semibold text-[#141413] hover:text-[#8B4513]"
                      >
                        {item.name}
                      </Link>
                      {item.variantLabel && (
                        <p className="text-xs text-[#68635D] mt-0.5">{item.variantLabel}</p>
                      )}
                      <p className="text-xs font-medium text-[#8B4513] mt-1">
                        {formatPrice(item.unitPrice, settings.currency, settings.currencySymbol)} each
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-5">
                    <div className="inline-flex items-center rounded-full border border-[#E6E0D8] bg-[#FAF9F6]">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.quantity - 1)}
                        className="px-3 py-1.5 hover:text-[#8B4513]"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="px-2.5 text-xs font-semibold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.quantity + 1)}
                        disabled={item.quantity >= item.stock}
                        className="px-3 py-1.5 hover:text-[#8B4513] disabled:opacity-30"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <span className="text-sm font-bold text-[#141413] min-w-[72px] text-right">
                      {formatPrice(item.lineTotal, settings.currency, settings.currencySymbol)}
                    </span>

                    <button
                      type="button"
                      onClick={() => removeCartItem(item.id)}
                      className="text-[#68635D] hover:text-rose-600 p-1.5"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <aside className="lg:col-span-4">
              <div className="rounded-2xl border border-[#E6E0D8] bg-white p-6 space-y-4 sticky top-24">
                <h2 className="text-lg font-bold text-[#141413]">Order Summary</h2>
                <div className="space-y-2 text-sm border-b border-[#E6E0D8] pb-4">
                  <div className="flex justify-between">
                    <span className="text-[#68635D]">Subtotal ({cart.itemCount} items)</span>
                    <span className="font-semibold">
                      {formatPrice(cart.subtotal, settings.currency, settings.currencySymbol)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#68635D]">Estimated Delivery</span>
                    <span className="text-xs text-[#68635D]">
                      {cart.allFreeDelivery
                        ? "Free"
                        : `৳${settings.deliveryDhakaCost} (Dhaka) / ৳${settings.deliveryOutsideDhakaCost}`}
                    </span>
                  </div>
                </div>
                <div className="flex justify-between text-base font-bold text-[#141413]">
                  <span>Estimated Total</span>
                  <span>
                    {formatPrice(cart.subtotal, settings.currency, settings.currencySymbol)}
                  </span>
                </div>
                <Link
                  href="/checkout"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#141413] px-6 py-3 text-sm font-semibold text-white hover:bg-[#8B4513] transition"
                >
                  Proceed to Checkout <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/products"
                  className="block text-center text-xs font-medium text-[#68635D] hover:text-[#141413]"
                >
                  Continue Shopping
                </Link>
              </div>
            </aside>
          </div>
        )}
      </main>
      <SiteFooter />
      <CartDrawer />
    </>
  );
}
