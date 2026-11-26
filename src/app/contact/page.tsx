"use client";

import React, { useEffect, useState } from "react";
import { Phone, Mail, MapPin, Clock, Facebook, Send } from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { CartDrawer } from "@/components/CartDrawer";

export default function ContactPage() {
  const { settings, showToast } = useStore();
  const [categories, setCategories] = useState<
    Array<{ id: string; name: string; nameEn: string; slug: string }>
  >([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => setCategories(d.categories || []))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not send message", "error");
      } else {
        setSent(true);
        setName("");
        setEmail("");
        setPhone("");
        setSubject("");
        setMessage("");
        showToast("Message sent to XORJA support!");
      }
    } catch {
      showToast("Network error sending message", "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <SiteHeader categories={categories} />
      <main className="flex-1">
        <section className="border-b border-[#E6E0D8] bg-[#F3EFE9] py-12">
          <div className="container-xorja text-center max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B4513]">
              Get in Touch
            </p>
            <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-[#141413]">
              Contact XORJA
            </h1>
            <p className="mt-2 text-sm text-[#68635D]">
              Questions about sizing, wallets, bulk orders, or delivery? Our Dhaka team is available 24 hours.
            </p>
          </div>
        </section>

        <section className="container-xorja py-12 grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-[#E6E0D8] bg-white p-6 space-y-5">
              <h2 className="text-lg font-bold text-[#141413]">Direct Channels</h2>
              <div className="space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <Phone className="h-4 w-4 text-[#8B4513] mt-1" />
                  <div>
                    <p className="font-semibold text-[#141413]">Phone &amp; WhatsApp</p>
                    <a href={`tel:${settings.phone}`} className="text-[#68635D] hover:text-[#8B4513]">
                      {settings.phone}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Mail className="h-4 w-4 text-[#8B4513] mt-1" />
                  <div>
                    <p className="font-semibold text-[#141413]">Email</p>
                    <a href={`mailto:${settings.email}`} className="text-[#68635D] hover:text-[#8B4513]">
                      {settings.email}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="h-4 w-4 text-[#8B4513] mt-1" />
                  <div>
                    <p className="font-semibold text-[#141413]">Location</p>
                    <p className="text-[#68635D]">{settings.address}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Clock className="h-4 w-4 text-[#8B4513] mt-1" />
                  <div>
                    <p className="font-semibold text-[#141413]">Opening Hours</p>
                    <p className="text-[#68635D]">{settings.openingHours}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Facebook className="h-4 w-4 text-[#8B4513] mt-1" />
                  <div>
                    <p className="font-semibold text-[#141413]">Facebook Page</p>
                    <a
                      href={settings.facebookUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#8B4513] hover:underline"
                    >
                      facebook.com/xorja ({settings.facebookFollowers})
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-[#E6E0D8] bg-white p-6 sm:p-8">
              <h2 className="text-lg font-bold text-[#141413] mb-5">Send Us a Message</h2>
              {sent && (
                <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800 font-medium">
                  Thank you! Your message has been saved and our team will reply shortly.
                </div>
              )}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium mb-1">Full Name *</label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Email Address *</label>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium mb-1">Phone / WhatsApp</label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Subject</label>
                    <input
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Product inquiry, order help..."
                      className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Message *</label>
                  <textarea
                    required
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={sending}
                  className="inline-flex items-center gap-2 rounded-full bg-[#141413] px-6 py-3 text-sm font-semibold text-white hover:bg-[#8B4513] transition cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  {sending ? "Sending..." : "Send Message"}
                </button>
              </form>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
      <CartDrawer />
    </>
  );
}
