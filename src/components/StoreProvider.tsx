"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { StoreSettings } from "@/lib/settings";

export interface CartItemDTO {
  id: string;
  productId: string;
  variantId: string | null;
  name: string;
  nameBn: string;
  slug: string;
  sku: string;
  image: string;
  variantLabel: string | null;
  unitPrice: number;
  regularPrice: number;
  quantity: number;
  stock: number;
  freeDelivery: boolean;
  lineTotal: number;
}

export interface CartState {
  items: CartItemDTO[];
  subtotal: number;
  itemCount: number;
  allFreeDelivery: boolean;
}

export interface CustomerDTO {
  id: string;
  name: string;
  email: string;
  phone: string | null;
}

interface ToastMsg {
  id: number;
  text: string;
  type: "success" | "error";
}

interface StoreContextValue {
  settings: StoreSettings;
  cart: CartState;
  customer: CustomerDTO | null;
  wishlistIds: string[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  refreshCart: () => Promise<void>;
  refreshCustomer: () => Promise<void>;
  addToCart: (productId: string, variantId?: string | null, quantity?: number) => Promise<boolean>;
  updateCartQty: (itemId: string, quantity: number) => Promise<void>;
  removeCartItem: (itemId: string) => Promise<void>;
  toggleWishlist: (productId: string) => Promise<void>;
  showToast: (text: string, type?: "success" | "error") => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({
  children,
  initialSettings,
}: {
  children: React.ReactNode;
  initialSettings: StoreSettings;
}) {
  const [settings] = useState<StoreSettings>(initialSettings);
  const [cart, setCart] = useState<CartState>({
    items: [],
    subtotal: 0,
    itemCount: 0,
    allFreeDelivery: false,
  });
  const [customer, setCustomer] = useState<CustomerDTO | null>(null);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMsg[]>([]);

  const showToast = useCallback((text: string, type: "success" | "error" = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCart(data);
      }
    } catch {
      // ignore transient errors
    }
  }, []);

  const refreshCustomer = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCustomer(data.user || null);
        if (data.user) {
          const wRes = await fetch("/api/account/wishlist", { cache: "no-store" });
          if (wRes.ok) {
            const wData = await wRes.json();
            setWishlistIds((wData.items || []).map((w: { productId: string }) => w.productId));
          }
        } else {
          setWishlistIds([]);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    refreshCart();
    refreshCustomer();
  }, [refreshCart, refreshCustomer]);

  const addToCart = useCallback(
    async (productId: string, variantId: string | null = null, quantity = 1) => {
      try {
        const res = await fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId, variantId, quantity }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Could not add item to cart", "error");
          return false;
        }
        setCart(data);
        setCartOpen(true);
        showToast("Added to your bag");
        return true;
      } catch {
        showToast("Network error adding item", "error");
        return false;
      }
    },
    [showToast]
  );

  const updateCartQty = useCallback(
    async (itemId: string, quantity: number) => {
      try {
        const res = await fetch("/api/cart", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ itemId, quantity }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Failed to update quantity", "error");
          return;
        }
        setCart(data);
      } catch {
        showToast("Failed to update quantity", "error");
      }
    },
    [showToast]
  );

  const removeCartItem = useCallback(
    async (itemId: string) => {
      try {
        const res = await fetch(`/api/cart?itemId=${encodeURIComponent(itemId)}`, {
          method: "DELETE",
        });
        if (res.ok) {
          const data = await res.json();
          setCart(data);
          showToast("Removed from bag");
        }
      } catch {
        showToast("Failed to remove item", "error");
      }
    },
    [showToast]
  );

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (!customer) {
        showToast("Please sign in to save items to your wishlist", "error");
        return;
      }
      try {
        const res = await fetch("/api/account/wishlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Failed to update wishlist", "error");
          return;
        }
        setWishlistIds((prev) =>
          data.wishlisted ? [...prev, productId] : prev.filter((id) => id !== productId)
        );
        showToast(data.wishlisted ? "Saved to wishlist" : "Removed from wishlist");
      } catch {
        showToast("Wishlist update failed", "error");
      }
    },
    [customer, showToast]
  );

  return (
    <StoreContext.Provider
      value={{
        settings,
        cart,
        customer,
        wishlistIds,
        cartOpen,
        setCartOpen,
        refreshCart,
        refreshCustomer,
        addToCart,
        updateCartQty,
        removeCartItem,
        toggleWishlist,
        showToast,
      }}
    >
      {children}
      {/* Toast Notifications */}
      <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-lg px-4 py-2.5 text-sm font-medium shadow-lg border transition-all ${
              t.type === "error"
                ? "bg-rose-950 text-white border-rose-800"
                : "bg-[#141413] text-white border-stone-700"
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
