"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Phone, Mail, MapPin, Clock, Facebook, ArrowRight } from "lucide-react";
import { useStore } from "./StoreProvider";

export function SiteFooter() {
  const { settings, showToast } = useStore();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Subscription failed", "error");
      } else {
        showToast("Subscribed to XORJA updates!");
        setEmail("");
      }
    } catch {
      showToast("Network error", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="border-t border-[#E6E0D8] bg-[#141413] text-[#FAF9F6] mt-auto">
      <div className="container-xorja py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <img
                src={settings.logoUrl || "/uploads/xorja/xorja-logo.jpg"}
                alt={settings.storeName}
                className="h-11 w-11 rounded-full object-cover border border-stone-700"
              />
              <div>
                <h3 className="text-lg font-bold tracking-tight text-white">
                  {settings.storeName}
                </h3>
                <p className="text-xs text-[#D6B89C]">{settings.tagline}</p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-stone-300">
              Welcome to XORJA. Premium Clothing &amp; Quality Wallets alongside curated daily essentials. Based in Dhaka, Bangladesh — built for customers who want premium quality without overpaying.
            </p>
            <p className="text-xs font-medium text-[#D6B89C]">
              {settings.facebookFollowers}
            </p>
          </div>

          {/* Shop & Info */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-widest text-stone-400 mb-4">
              Explore
            </h4>
            <ul className="space-y-2.5 text-sm text-stone-300">
              <li><Link href="/products" className="hover:text-white transition">Shop All</Link></li>
              <li><Link href="/products?category=quality-wallets" className="hover:text-white transition">Quality Wallets</Link></li>
              <li><Link href="/products?category=premium-clothing" className="hover:text-white transition">Premium Clothing</Link></li>
              <li><Link href="/track-order" className="hover:text-white transition">Track Order</Link></li>
              <li><Link href="/about" className="hover:text-white transition">About XORJA</Link></li>
              <li><Link href="/faq" className="hover:text-white transition">FAQ</Link></li>
            </ul>
          </div>

          {/* Policies & Contact */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-widest text-stone-400 mb-4">
              Policies &amp; Support
            </h4>
            <ul className="space-y-2.5 text-sm text-stone-300">
              <li><Link href="/shipping-policy" className="hover:text-white transition">Shipping Policy</Link></li>
              <li><Link href="/return-policy" className="hover:text-white transition">Return &amp; Refund Policy</Link></li>
              <li><Link href="/privacy-policy" className="hover:text-white transition">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-white transition">Terms &amp; Conditions</Link></li>
              <li><Link href="/contact" className="hover:text-white transition">Contact Us</Link></li>
            </ul>
          </div>

          {/* Contact & Newsletter */}
          <div className="space-y-4">
            <h4 className="text-xs font-semibold uppercase tracking-widest text-stone-400">
              Connect With Us
            </h4>
            <ul className="space-y-2 text-xs text-stone-300">
              <li className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-[#D6B89C]" />
                <a href={`tel:${settings.phone}`} className="hover:text-white">
                  {settings.phone} (WhatsApp)
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-[#D6B89C]" />
                <a href={`mailto:${settings.email}`} className="hover:text-white">
                  {settings.email}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-[#D6B89C]" />
                <span>{settings.address}</span>
              </li>
              <li className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-[#D6B89C]" />
                <span>Open {settings.openingHours}</span>
              </li>
            </ul>

            <form onSubmit={handleSubscribe} className="pt-2">
              <label className="block text-xs font-medium text-stone-300 mb-1.5">
                Newsletter
              </label>
              <div className="flex rounded-full border border-stone-700 bg-stone-900 p-1">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your email address"
                  className="flex-1 bg-transparent px-3 text-xs text-white placeholder:text-stone-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-full bg-[#8B4513] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#A0522D] transition inline-flex items-center gap-1"
                >
                  Join <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </form>

            <a
              href={settings.facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-stone-700 px-3.5 py-1.5 text-xs text-stone-200 hover:border-white transition"
            >
              <Facebook className="h-3.5 w-3.5" />
              Follow @xorja on Facebook
            </a>
          </div>
        </div>

        <div className="mt-12 border-t border-stone-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-400">
          <p>© {new Date().getFullYear()} {settings.storeName} — https://xorja.com. All rights reserved.</p>
          <p>Cash on Delivery: Dhaka ৳{settings.deliveryDhakaCost} • Outside Dhaka ৳{settings.deliveryOutsideDhakaCost}</p>
        </div>
      </div>
    </footer>
  );
}
