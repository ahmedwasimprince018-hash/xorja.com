"use client";

import React from "react";
import Link from "next/link";
import { Heart, ShoppingBag, MessageCircle } from "lucide-react";
import { useStore } from "./StoreProvider";
import { formatPrice } from "@/lib/format";

export interface ProductCardData {
  id: string;
  name: string;
  nameEn: string | null;
  slug: string;
  regularPrice: number;
  salePrice: number | null;
  priceAvailable: boolean;
  stock: number;
  freeDelivery: boolean;
  category?: { nameEn: string; slug: string } | null;
  images?: Array<{ url: string; alt?: string }>;
  variants?: Array<{ id: string; name: string }>;
}

export function ProductCard({ product }: { product: ProductCardData }) {
  const { addToCart, toggleWishlist, wishlistIds, settings } = useStore();
  const isWishlisted = wishlistIds.includes(product.id);
  const imageUrl = product.images?.[0]?.url || "/uploads/xorja/xorja-logo.jpg";
  const displayName = product.nameEn || product.name;
  const activePrice =
    product.salePrice !== null && product.salePrice > 0
      ? product.salePrice
      : product.regularPrice;
  const hasDiscount =
    product.priceAvailable &&
    product.salePrice !== null &&
    product.salePrice > 0 &&
    product.salePrice < product.regularPrice;

  const hasVariants = (product.variants?.length || 0) > 1;

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-[#E6E0D8] bg-white transition hover:shadow-md">
      <div className="relative aspect-[4/4] w-full overflow-hidden bg-[#F3EFE9]">
        <Link href={`/products/${product.slug}`} className="block h-full w-full">
          <img
            src={imageUrl}
            alt={displayName}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        </Link>

        {/* Badges */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
          {hasDiscount && (
            <span className="rounded-full bg-[#141413] px-2.5 py-0.5 text-[11px] font-semibold text-white">
              Save {formatPrice(product.regularPrice - activePrice, settings.currency, settings.currencySymbol)}
            </span>
          )}
          {product.freeDelivery && (
            <span className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-[11px] font-medium text-white">
              Free Delivery
            </span>
          )}
          {product.stock <= 0 && (
            <span className="rounded-full bg-rose-700 px-2.5 py-0.5 text-[11px] font-medium text-white">
              Out of Stock
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label="Toggle wishlist"
          className={`absolute top-2.5 right-2.5 rounded-full p-2 backdrop-blur-sm transition ${
            isWishlisted
              ? "bg-[#8B4513] text-white"
              : "bg-white/85 text-[#141413] hover:bg-white"
          }`}
        >
          <Heart className={`h-4 w-4 ${isWishlisted ? "fill-current" : ""}`} />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          {product.category && (
            <Link
              href={`/products?category=${product.category.slug}`}
              className="text-[11px] font-medium uppercase tracking-wider text-[#8B4513] hover:underline"
            >
              {product.category.nameEn}
            </Link>
          )}
          <Link href={`/products/${product.slug}`} className="mt-1 block">
            <h3 className="text-sm font-semibold text-[#141413] line-clamp-2 leading-snug group-hover:text-[#8B4513] transition">
              {displayName}
            </h3>
            {product.nameEn && product.name !== product.nameEn && (
              <p className="mt-0.5 text-xs text-[#68635D] line-clamp-1">{product.name}</p>
            )}
          </Link>
        </div>

        <div className="mt-3 pt-3 border-t border-[#F3EFE9] flex items-center justify-between gap-2">
          <div>
            {product.priceAvailable ? (
              <div className="flex items-baseline gap-1.5">
                <span className="text-base font-bold text-[#141413]">
                  {formatPrice(activePrice, settings.currency, settings.currencySymbol)}
                </span>
                {hasDiscount && (
                  <span className="text-xs text-[#68635D] line-through">
                    {formatPrice(product.regularPrice, settings.currency, settings.currencySymbol)}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-xs font-semibold text-[#8B4513]">Price on Inquiry</span>
            )}
          </div>

          {!product.priceAvailable ? (
            <Link
              href={`/products/${product.slug}`}
              className="inline-flex items-center gap-1 rounded-full border border-[#E6E0D8] px-3 py-1.5 text-xs font-medium text-[#141413] hover:border-[#8B4513] hover:text-[#8B4513] transition"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Inquire
            </Link>
          ) : product.stock <= 0 ? (
            <span className="text-xs font-medium text-rose-700">Sold Out</span>
          ) : hasVariants ? (
            <Link
              href={`/products/${product.slug}`}
              className="inline-flex items-center gap-1 rounded-full bg-[#141413] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#8B4513] transition"
            >
              Select Option
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => addToCart(product.id, product.variants?.[0]?.id || null, 1)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#141413] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#8B4513] transition cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              Add
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
