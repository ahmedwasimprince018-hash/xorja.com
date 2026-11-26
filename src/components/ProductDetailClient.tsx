"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  Zap,
  ZoomIn,
  X,
  Star,
  Truck,
  ShieldCheck,
  MessageCircle,
} from "lucide-react";
import { useStore } from "./StoreProvider";
import { ProductCard, type ProductCardData } from "./ProductCard";
import { formatPrice, parseDescriptionBlocks, sanitizeRichText } from "@/lib/format";

interface FullProduct {
  id: string;
  name: string;
  nameEn: string | null;
  slug: string;
  sku: string;
  brand: string;
  shortDescription: string;
  description: string;
  specifications: string;
  regularPrice: number;
  salePrice: number | null;
  priceAvailable: boolean;
  stock: number;
  weight: string | null;
  weightUnit: string | null;
  freeDelivery: boolean;
  category: { id: string; name: string; nameEn: string; slug: string };
  images: Array<{ id: string; url: string; alt: string }>;
  variants: Array<{
    id: string;
    name: string;
    sku: string;
    color: string | null;
    size: string | null;
    weight: string | null;
    price: number | null;
    stock: number;
    image: string | null;
  }>;
  reviews: Array<{
    id: string;
    authorName: string;
    rating: number;
    comment: string;
    createdAt: string | Date;
  }>;
}

export function ProductDetailClient({
  product,
  related,
}: {
  product: FullProduct;
  related: ProductCardData[];
}) {
  const router = useRouter();
  const { addToCart, toggleWishlist, wishlistIds, customer, settings, showToast } = useStore();

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    product.variants[0]?.id || null
  );
  const selectedVariant = useMemo(
    () => product.variants.find((v) => v.id === selectedVariantId) || null,
    [product.variants, selectedVariantId]
  );

  const gallery = useMemo(() => {
    const urls = product.images.map((i) => i.url);
    if (selectedVariant?.image && !urls.includes(selectedVariant.image)) {
      urls.unshift(selectedVariant.image);
    }
    return urls.length > 0 ? urls : ["/uploads/xorja/xorja-logo.jpg"];
  }, [product.images, selectedVariant]);

  const [activeImage, setActiveImage] = useState(gallery[0]);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50, active: false });
  const [quantity, setQuantity] = useState(1);

  // Reviews
  const [reviews, setReviews] = useState(product.reviews);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  // Recently Viewed
  const [recentlyViewed, setRecentlyViewed] = useState<ProductCardData[]>([]);

  useEffect(() => {
    if (selectedVariant?.image) {
      setActiveImage(selectedVariant.image);
    } else if (gallery[0]) {
      setActiveImage(gallery[0]);
    }
  }, [selectedVariant, gallery]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("xorja_recently_viewed");
      const list: ProductCardData[] = raw ? JSON.parse(raw) : [];
      const currentEntry: ProductCardData = {
        id: product.id,
        name: product.name,
        nameEn: product.nameEn,
        slug: product.slug,
        regularPrice: product.regularPrice,
        salePrice: product.salePrice,
        priceAvailable: product.priceAvailable,
        stock: product.stock,
        freeDelivery: product.freeDelivery,
        category: { nameEn: product.category.nameEn, slug: product.category.slug },
        images: product.images.slice(0, 1),
        variants: product.variants.map((v) => ({ id: v.id, name: v.name })),
      };
      const filtered = list.filter((p) => p.id !== product.id);
      setRecentlyViewed(filtered.slice(0, 4));
      localStorage.setItem(
        "xorja_recently_viewed",
        JSON.stringify([currentEntry, ...filtered].slice(0, 8))
      );
    } catch {
      // ignore storage errors
    }
  }, [product]);

  const maxStock = selectedVariant ? selectedVariant.stock : product.stock;
  const activePrice =
    selectedVariant?.price && selectedVariant.price > 0
      ? selectedVariant.price
      : product.salePrice !== null && product.salePrice > 0
      ? product.salePrice
      : product.regularPrice;
  const hasDiscount =
    product.priceAvailable &&
    product.salePrice !== null &&
    product.salePrice > 0 &&
    activePrice < product.regularPrice;

  const isWishlisted = wishlistIds.includes(product.id);
  const specs: Array<{ label: string; value: string }> = useMemo(() => {
    try {
      const parsed = JSON.parse(product.specifications || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [product.specifications]);

  const parsedDesc = useMemo(
    () => parseDescriptionBlocks(product.description),
    [product.description]
  );

  const handleBuyNow = () => {
    const params = new URLSearchParams({
      buyNow: product.id,
      qty: String(quantity),
    });
    if (selectedVariantId) params.set("variant", selectedVariantId);
    router.push(`/checkout?${params.toString()}`);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setSubmittingReview(true);
    try {
      const res = await fetch(`/api/products/${product.slug}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not submit review", "error");
      } else {
        setReviews((prev) => [data.review, ...prev]);
        setComment("");
        showToast("Thank you for your review!");
      }
    } catch {
      showToast("Failed to submit review", "error");
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="container-xorja py-8">
      {/* Breadcrumb */}
      <nav className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[#68635D]">
        <Link href="/" className="hover:text-[#141413]">Home</Link>
        <span>/</span>
        <Link href="/products" className="hover:text-[#141413]">Shop</Link>
        <span>/</span>
        <Link href={`/products?category=${product.category.slug}`} className="hover:text-[#141413]">
          {product.category.nameEn}
        </Link>
        <span>/</span>
        <span className="text-[#141413] font-medium truncate">{product.nameEn || product.name}</span>
      </nav>

      {/* Main Product Grid */}
      <div className="grid gap-10 lg:grid-cols-12">
        {/* Image Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div
            className="relative aspect-square overflow-hidden rounded-2xl border border-[#E6E0D8] bg-white cursor-zoom-in"
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 100;
              const y = ((e.clientY - rect.top) / rect.height) * 100;
              setZoomPos({ x, y, active: true });
            }}
            onMouseLeave={() => setZoomPos((p) => ({ ...p, active: false }))}
            onClick={() => setZoomOpen(true)}
          >
            <img
              src={activeImage}
              alt={product.nameEn || product.name}
              style={
                zoomPos.active
                  ? { transformOrigin: `${zoomPos.x}% ${zoomPos.y}%`, transform: "scale(1.5)" }
                  : undefined
              }
              className="h-full w-full object-cover transition-transform duration-200"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomOpen(true);
              }}
              aria-label="Zoom image"
              className="absolute bottom-3 right-3 rounded-full bg-white/90 p-2 text-[#141413] shadow hover:bg-white"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>

          {gallery.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {gallery.map((url, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImage(url)}
                  className={`h-20 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition cursor-pointer ${
                    activeImage === url ? "border-[#8B4513]" : "border-[#E6E0D8] opacity-75 hover:opacity-100"
                  }`}
                >
                  <img src={url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8B4513]">
              <span>{product.brand}</span>
              <span>•</span>
              <span>SKU: {selectedVariant?.sku || product.sku}</span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#141413]">
              {product.nameEn || product.name}
            </h1>
            {product.nameEn && product.name !== product.nameEn && (
              <p className="mt-1 text-base text-[#68635D]">{product.name}</p>
            )}
          </div>

          {/* Price & Availability */}
          <div className="rounded-2xl border border-[#E6E0D8] bg-white p-5 space-y-2">
            {product.priceAvailable ? (
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-3xl font-bold text-[#141413]">
                  {formatPrice(activePrice, settings.currency, settings.currencySymbol)}
                </span>
                {hasDiscount && (
                  <>
                    <span className="text-base text-[#68635D] line-through">
                      {formatPrice(product.regularPrice, settings.currency, settings.currencySymbol)}
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                      Save {formatPrice(product.regularPrice - activePrice, settings.currency, settings.currencySymbol)}
                    </span>
                  </>
                )}
              </div>
            ) : (
              <div>
                <p className="text-lg font-semibold text-[#8B4513]">
                  Price Not Listed Yet
                </p>
                <p className="text-xs text-[#68635D]">
                  Contact XORJA on WhatsApp ({settings.phone}) or Facebook to inquire, or set a price in the admin dashboard.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
              {maxStock > 0 ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" />
                  In Stock ({maxStock} available)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-medium text-rose-700">
                  <span className="h-2 w-2 rounded-full bg-rose-600" />
                  Out of Stock
                </span>
              )}
              {product.freeDelivery && (
                <span className="rounded-full bg-[#F3EFE9] px-2.5 py-0.5 font-medium text-[#8B4513]">
                  Free Delivery Eligible
                </span>
              )}
            </div>
          </div>

          {product.shortDescription && (
            <p className="text-sm leading-relaxed text-[#68635D]">
              {product.shortDescription}
            </p>
          )}

          {/* Variants */}
          {product.variants.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#141413]">
                Select Option: <span className="text-[#8B4513]">{selectedVariant?.name}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setSelectedVariantId(v.id);
                      setQuantity(1);
                    }}
                    className={`rounded-full border px-4 py-2 text-xs font-medium transition cursor-pointer ${
                      selectedVariantId === v.id
                        ? "border-[#141413] bg-[#141413] text-white"
                        : "border-[#E6E0D8] bg-white text-[#141413] hover:border-[#8B4513]"
                    }`}
                  >
                    {v.name} {v.stock <= 0 ? "(Out)" : ""}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="space-y-3 pt-1">
            {product.priceAvailable && maxStock > 0 ? (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex items-center rounded-full border border-[#E6E0D8] bg-white">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="px-3.5 py-2.5 text-[#141413] hover:text-[#8B4513]"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-10 text-center text-sm font-semibold">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                      disabled={quantity >= maxStock}
                      className="px-3.5 py-2.5 text-[#141413] hover:text-[#8B4513] disabled:opacity-30"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => addToCart(product.id, selectedVariantId, quantity)}
                    className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 rounded-full bg-[#141413] px-6 py-3 text-sm font-semibold text-white hover:bg-[#8B4513] transition cursor-pointer"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    Add to Cart
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.id)}
                    aria-label="Add to wishlist"
                    className={`rounded-full border p-3 transition cursor-pointer ${
                      isWishlisted
                        ? "border-[#8B4513] bg-[#8B4513] text-white"
                        : "border-[#E6E0D8] bg-white text-[#141413] hover:border-[#8B4513]"
                    }`}
                  >
                    <Heart className={`h-5 w-5 ${isWishlisted ? "fill-current" : ""}`} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleBuyNow}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full border-2 border-[#8B4513] bg-[#8B4513] px-6 py-3 text-sm font-semibold text-white hover:bg-[#6D350D] transition cursor-pointer"
                >
                  <Zap className="h-4 w-4" />
                  Buy Now (Express Checkout)
                </button>
              </>
            ) : !product.priceAvailable ? (
              <div className="flex flex-wrap gap-3">
                <a
                  href={`https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(
                    `Hello XORJA, I would like to inquire about: ${product.nameEn || product.name} (SKU: ${product.sku})`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-emerald-700 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-800 transition"
                >
                  <MessageCircle className="h-4 w-4" />
                  Inquire on WhatsApp ({settings.phone})
                </a>
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  className={`rounded-full border px-4 py-3 text-sm font-medium transition ${
                    isWishlisted
                      ? "border-[#8B4513] bg-[#8B4513] text-white"
                      : "border-[#E6E0D8] bg-white text-[#141413]"
                  }`}
                >
                  <Heart className={`h-5 w-5 ${isWishlisted ? "fill-current" : ""}`} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled
                className="w-full rounded-full bg-stone-200 px-6 py-3 text-sm font-semibold text-stone-500 cursor-not-allowed"
              >
                Currently Out of Stock
              </button>
            )}
          </div>

          {/* Delivery & Guarantee */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-[#F3EFE9] p-4 text-xs text-[#141413]">
            <div className="flex items-start gap-2.5">
              <Truck className="h-4 w-4 text-[#8B4513] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Nationwide Cash on Delivery</p>
                <p className="text-[#68635D]">
                  Inside Dhaka ৳{settings.deliveryDhakaCost} • Outside Dhaka ৳{settings.deliveryOutsideDhakaCost}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[#8B4513] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">XORJA Quality Promise</p>
                <p className="text-[#68635D]">Return policy available on verified issues</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Specifications & Full Description */}
      <div className="mt-12 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8 rounded-2xl border border-[#E6E0D8] bg-white p-6 sm:p-8 space-y-5">
          <h2 className="text-xl font-bold text-[#141413] border-b border-[#E6E0D8] pb-3">
            Product Description
          </h2>
          {parsedDesc.isBlocks ? (
            <div className="space-y-4 text-sm leading-relaxed text-[#141413]">
              {parsedDesc.blocks.map((block, idx) => {
                if (block.type === "delimiter") {
                  return <hr key={idx} className="border-[#E6E0D8] my-4" />;
                }
                if (block.type === "header") {
                  return (
                    <h3
                      key={idx}
                      className="text-base font-bold text-[#141413]"
                      dangerouslySetInnerHTML={{
                        __html: sanitizeRichText(block.data.text || ""),
                      }}
                    />
                  );
                }
                if (block.type === "list" && Array.isArray(block.data.items)) {
                  return (
                    <ul key={idx} className="list-disc pl-5 space-y-1.5 text-[#68635D]">
                      {block.data.items.map((item, i) => {
                        const txt = typeof item === "string" ? item : item?.content || "";
                        return (
                          <li
                            key={i}
                            dangerouslySetInnerHTML={{ __html: sanitizeRichText(txt) }}
                          />
                        );
                      })}
                    </ul>
                  );
                }
                return (
                  <p
                    key={idx}
                    className="text-[#68635D]"
                    dangerouslySetInnerHTML={{
                      __html: sanitizeRichText(block.data?.text || ""),
                    }}
                  />
                );
              })}
            </div>
          ) : (
            <div
              className="prose prose-sm max-w-none text-[#68635D]"
              dangerouslySetInnerHTML={{
                __html: sanitizeRichText(
                  parsedDesc.plainHtml || product.shortDescription || "No additional description."
                ),
              }}
            />
          )}
        </div>

        {/* Specifications + Reviews */}
        <div className="lg:col-span-4 space-y-6">
          {specs.length > 0 && (
            <div className="rounded-2xl border border-[#E6E0D8] bg-white p-6">
              <h3 className="text-base font-bold text-[#141413] mb-4">Specifications</h3>
              <dl className="divide-y divide-[#F3EFE9] text-xs">
                {specs.map((s, i) => (
                  <div key={i} className="flex justify-between gap-4 py-2.5">
                    <dt className="font-medium text-[#68635D]">{s.label}</dt>
                    <dd className="font-semibold text-[#141413] text-right">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {/* Customer Reviews */}
          <div className="rounded-2xl border border-[#E6E0D8] bg-white p-6 space-y-4">
            <h3 className="text-base font-bold text-[#141413]">
              Customer Reviews ({reviews.length})
            </h3>
            {reviews.length === 0 ? (
              <p className="text-xs text-[#68635D]">
                No reviews yet. Be the first customer to review this item.
              </p>
            ) : (
              <div className="space-y-3">
                {reviews.map((r) => (
                  <div key={r.id} className="border-t border-[#F3EFE9] pt-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#141413]">{r.authorName}</span>
                      <span className="flex items-center gap-0.5 text-amber-600">
                        {Array.from({ length: r.rating }).map((_, idx) => (
                          <Star key={idx} className="h-3 w-3 fill-current" />
                        ))}
                      </span>
                    </div>
                    <p className="mt-1 text-[#68635D]">{r.comment}</p>
                  </div>
                ))}
              </div>
            )}

            {customer ? (
              <form onSubmit={handleReviewSubmit} className="border-t border-[#E6E0D8] pt-4 space-y-2.5">
                <p className="text-xs font-semibold text-[#141413]">Write a Review</p>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      className="text-amber-500 cursor-pointer"
                    >
                      <Star className={`h-4 w-4 ${n <= rating ? "fill-current" : "text-stone-300"}`} />
                    </button>
                  ))}
                </div>
                <textarea
                  required
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share your experience..."
                  className="w-full rounded-lg border border-[#E6E0D8] p-2.5 text-xs focus:border-[#8B4513] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="rounded-full bg-[#141413] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#8B4513]"
                >
                  Submit Review
                </button>
              </form>
            ) : (
              <p className="text-xs text-[#68635D] border-t border-[#E6E0D8] pt-3">
                <Link href="/account/login" className="text-[#8B4513] font-semibold hover:underline">
                  Sign in
                </Link>{" "}
                to leave a verified customer review.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-14">
          <h2 className="text-xl font-bold text-[#141413] mb-5">Related Products</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed */}
      {recentlyViewed.length > 0 && (
        <section className="mt-14">
          <h2 className="text-xl font-bold text-[#141413] mb-5">Recently Viewed</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {recentlyViewed.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Lightbox Modal */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            className="absolute top-5 right-5 rounded-full bg-white p-2 text-[#141413]"
            aria-label="Close zoom"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={activeImage}
            alt={product.nameEn || product.name}
            className="max-h-[90vh] max-w-[90vw] rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
