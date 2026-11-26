"use client";

import React from "react";
import Link from "next/link";
import { X, Plus, Minus, Trash2, ShoppingBag, ArrowRight } from "lucide-react";
import { useStore } from "./StoreProvider";
import { formatPrice } from "@/lib/format";

export function CartDrawer() {
  const { cart, cartOpen, setCartOpen, updateCartQty, removeCartItem, settings } = useStore();

  if (!cartOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity"
        onClick={() => setCartOpen(false)}
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E6E0D8] px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-[#8B4513]" />
            <h2 className="text-base font-semibold text-[#141413]">
              Your Bag ({cart.itemCount})
            </h2>
          </div>
          <button
            onClick={() => setCartOpen(false)}
            className="rounded-full p-1.5 text-[#68635D] hover:bg-[#F3EFE9] hover:text-[#141413]"
            aria-label="Close bag"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {cart.items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="rounded-full bg-[#F3EFE9] p-4 mb-3">
                <ShoppingBag className="h-7 w-7 text-[#8B4513]" />
              </div>
              <p className="text-sm font-medium text-[#141413]">Your shopping bag is empty</p>
              <p className="mt-1 text-xs text-[#68635D]">
                Explore XORJA wallets, shirts, and curated essentials.
              </p>
              <Link
                href="/products"
                onClick={() => setCartOpen(false)}
                className="mt-5 rounded-full bg-[#141413] px-5 py-2 text-xs font-medium text-white hover:bg-[#8B4513] transition"
              >
                Continue Shopping
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[#E6E0D8]">
              {cart.items.map((item) => (
                <li key={item.id} className="flex gap-4 py-4">
                  <Link
                    href={`/products/${item.slug}`}
                    onClick={() => setCartOpen(false)}
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-[#E6E0D8] bg-[#FAF9F6]"
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  </Link>
                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/products/${item.slug}`}
                          onClick={() => setCartOpen(false)}
                          className="text-sm font-medium text-[#141413] hover:text-[#8B4513] line-clamp-2"
                        >
                          {item.name}
                        </Link>
                        <button
                          onClick={() => removeCartItem(item.id)}
                          className="text-[#68635D] hover:text-rose-600 p-1"
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      {item.variantLabel && (
                        <p className="text-xs text-[#68635D] mt-0.5">{item.variantLabel}</p>
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <div className="inline-flex items-center rounded-full border border-[#E6E0D8] bg-[#FAF9F6]">
                        <button
                          onClick={() => updateCartQty(item.id, item.quantity - 1)}
                          className="px-2.5 py-1 text-[#141413] hover:text-[#8B4513]"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-2 text-xs font-medium">{item.quantity}</span>
                        <button
                          onClick={() => updateCartQty(item.id, item.quantity + 1)}
                          disabled={item.quantity >= item.stock}
                          className="px-2.5 py-1 text-[#141413] hover:text-[#8B4513] disabled:opacity-30"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-semibold text-[#141413]">
                        {formatPrice(item.lineTotal, settings.currency, settings.currencySymbol)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {cart.items.length > 0 && (
          <div className="border-t border-[#E6E0D8] bg-[#FAF9F6] px-5 py-4 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#68635D]">Subtotal</span>
              <span className="text-base font-bold text-[#141413]">
                {formatPrice(cart.subtotal, settings.currency, settings.currencySymbol)}
              </span>
            </div>
            <p className="text-xs text-[#68635D]">
              Delivery: {cart.allFreeDelivery ? "Free Shipping" : `Dhaka ৳${settings.deliveryDhakaCost} • Outside ৳${settings.deliveryOutsideDhakaCost}`}
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Link
                href="/cart"
                onClick={() => setCartOpen(false)}
                className="flex items-center justify-center rounded-full border border-[#141413] bg-white px-4 py-2.5 text-xs font-semibold text-[#141413] hover:bg-[#F3EFE9] transition"
              >
                View Bag
              </Link>
              <Link
                href="/checkout"
                onClick={() => setCartOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-full bg-[#141413] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#8B4513] transition"
              >
                Checkout <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
