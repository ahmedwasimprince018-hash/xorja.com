"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  FolderTree,
  Users,
  Boxes,
  TicketPercent,
  FileText,
  BarChart3,
  Settings,
  LogOut,
  ExternalLink,
  Menu,
  X,
} from "lucide-react";
import { formatPrice } from "@/lib/format";
import { ProductsPanel } from "./ProductsPanel";
import { OrdersPanel } from "./OrdersPanel";
import {
  CategoriesPanel,
  CustomersPanel,
  InventoryPanel,
  CouponsPanel,
  ContentPanel,
  ReportsPanel,
  SettingsPanel,
} from "./OperationsPanels";

interface AdminInfo {
  id: string;
  name: string;
  email: string;
  role: string;
}

const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "products", label: "Products", icon: Package },
  { id: "orders", label: "Orders", icon: ShoppingCart },
  { id: "categories", label: "Categories", icon: FolderTree },
  { id: "customers", label: "Customers", icon: Users },
  { id: "inventory", label: "Inventory", icon: Boxes },
  { id: "coupons", label: "Coupons", icon: TicketPercent },
  { id: "content", label: "Content & Pages", icon: FileText },
  { id: "reports", label: "Reports", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
];

export function AdminWorkspace({ admin }: { admin: AdminInfo }) {
  const router = useRouter();
  const [section, setSection] = useState("overview");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toast, setToast] = useState<{ msg: string; err: boolean } | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [overview, setOverview] = useState<any>(null);

  const notify = (msg: string, err = false) => {
    setToast({ msg, err });
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    if (section === "overview") {
      fetch("/api/admin/overview")
        .then((r) => r.json())
        .then(setOverview)
        .catch(() => {});
    }
  }, [section]);

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    router.push("/admin/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen flex bg-stone-100">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-60 bg-[#141413] text-stone-200 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          mobileMenu ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-stone-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <img
              src="/uploads/xorja/xorja-logo.jpg"
              alt="XORJA"
              className="h-8 w-8 rounded-full object-cover"
            />
            <div>
              <p className="text-sm font-bold text-white leading-none">XORJA</p>
              <p className="text-[10px] uppercase tracking-widest text-[#D6B89C] mt-0.5">
                Admin Console
              </p>
            </div>
          </div>
          <button type="button" onClick={() => setMobileMenu(false)} className="lg:hidden">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setMobileMenu(false);
                }}
                className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition cursor-pointer ${
                  section === item.id
                    ? "bg-[#8B4513] text-white"
                    : "text-stone-300 hover:bg-stone-800 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-stone-800 p-3 space-y-2 text-xs">
          <Link
            href="/"
            target="_blank"
            className="flex items-center justify-between rounded-lg px-3 py-2 text-stone-300 hover:bg-stone-800"
          >
            <span>View Public Store</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-rose-300 hover:bg-stone-800 cursor-pointer"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-stone-200 bg-white px-4 sm:px-6 no-print">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenu(true)}
              className="lg:hidden rounded p-1.5 hover:bg-stone-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-sm font-bold uppercase tracking-wider text-[#141413]">
              {NAV_ITEMS.find((n) => n.id === section)?.label}
            </h1>
          </div>
          <div className="text-xs text-stone-600">
            Signed in as <strong className="text-[#141413]">{admin.email}</strong> ({admin.role})
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          {section === "overview" && (
            <div className="space-y-6 text-xs">
              {!overview ? (
                <p className="text-stone-500">Loading real-time store metrics...</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                    <div className="rounded-xl border border-stone-200 bg-white p-4">
                      <p className="text-stone-500">Total Revenue</p>
                      <p className="mt-1 text-lg font-bold">{formatPrice(overview.kpis.totalRevenue)}</p>
                    </div>
                    <div className="rounded-xl border border-stone-200 bg-white p-4">
                      <p className="text-stone-500">Total Orders</p>
                      <p className="mt-1 text-lg font-bold">{overview.kpis.totalOrders}</p>
                    </div>
                    <div className="rounded-xl border border-stone-200 bg-white p-4">
                      <p className="text-stone-500">Pending Orders</p>
                      <p className="mt-1 text-lg font-bold text-amber-700">{overview.kpis.pendingOrders}</p>
                    </div>
                    <div className="rounded-xl border border-stone-200 bg-white p-4">
                      <p className="text-stone-500">Delivered</p>
                      <p className="mt-1 text-lg font-bold text-emerald-700">{overview.kpis.completedOrders}</p>
                    </div>
                    <div className="rounded-xl border border-stone-200 bg-white p-4">
                      <p className="text-stone-500">Customers</p>
                      <p className="mt-1 text-lg font-bold">{overview.kpis.totalCustomers}</p>
                    </div>
                    <div className="rounded-xl border border-stone-200 bg-white p-4">
                      <p className="text-stone-500">Products (Low Stock)</p>
                      <p className="mt-1 text-lg font-bold">
                        {overview.kpis.totalProducts}{" "}
                        <span className="text-rose-600 text-xs">({overview.kpis.lowStockCount})</span>
                      </p>
                    </div>
                  </div>

                  {/* Sales 7-day chart */}
                  <div className="rounded-xl border border-stone-200 bg-white p-5">
                    <h2 className="text-sm font-bold mb-4">Last 7 Days Sales Overview (BDT)</h2>
                    <div className="grid grid-cols-7 gap-2 items-end h-32">
                      {(() => {
                        const maxRev = Math.max(
                          1,
                          // eslint-disable-next-line @typescript-eslint/no-explicit-any
                          ...overview.salesOverview.map((d: any) => d.revenue)
                        );
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        return overview.salesOverview.map((d: any) => (
                          <div key={d.date} className="flex flex-col items-center gap-1">
                            <span className="text-[10px] text-stone-500">
                              {d.revenue > 0 ? formatPrice(d.revenue) : "৳0"}
                            </span>
                            <div className="w-full bg-stone-100 rounded-t h-20 flex items-end">
                              <div
                                style={{ height: `${Math.max(4, Math.round((d.revenue / maxRev) * 100))}%` }}
                                className="w-full rounded-t bg-[#8B4513]"
                              />
                            </div>
                            <span className="text-[10px] text-stone-500">{d.date.slice(5)}</span>
                          </div>
                        ));
                      })()}
                    </div>
                  </div>

                  <div className="grid gap-6 lg:grid-cols-2">
                    <div className="rounded-xl border border-stone-200 bg-white p-5">
                      <h2 className="text-sm font-bold mb-3">Recent Orders</h2>
                      {overview.recentOrders.length === 0 ? (
                        <p className="text-stone-500">No orders placed yet.</p>
                      ) : (
                        <ul className="divide-y divide-stone-100">
                          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                          {overview.recentOrders.map((o: any) => (
                            <li key={o.id} className="py-2 flex justify-between items-center">
                              <div>
                                <p className="font-semibold">{o.orderNumber} — {o.customerName}</p>
                                <p className="text-[11px] text-stone-500">{o.status} • {o.paymentMethod}</p>
                              </div>
                              <span className="font-bold">{formatPrice(o.totalAmount)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="rounded-xl border border-stone-200 bg-white p-5">
                      <h2 className="text-sm font-bold mb-3">Low Stock Alerts (&le; 5 units)</h2>
                      {overview.lowStockProducts.length === 0 ? (
                        <p className="text-stone-500">All products have healthy stock levels.</p>
                      ) : (
                        <ul className="divide-y divide-stone-100">
                          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                          {overview.lowStockProducts.map((p: any) => (
                            <li key={p.id} className="py-2 flex justify-between items-center">
                              <span>{p.nameEn || p.name}</span>
                              <span className="rounded-full bg-rose-100 px-2 py-0.5 font-bold text-rose-700">
                                {p.stock} left
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {section === "products" && <ProductsPanel notify={notify} />}
          {section === "orders" && <OrdersPanel notify={notify} />}
          {section === "categories" && <CategoriesPanel notify={notify} />}
          {section === "customers" && <CustomersPanel notify={notify} />}
          {section === "inventory" && <InventoryPanel notify={notify} />}
          {section === "coupons" && <CouponsPanel notify={notify} />}
          {section === "content" && <ContentPanel notify={notify} />}
          {section === "reports" && <ReportsPanel />}
          {section === "settings" && <SettingsPanel notify={notify} />}
        </main>
      </div>

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-lg px-4 py-2.5 text-xs font-semibold text-white shadow-lg ${
            toast.err ? "bg-rose-700" : "bg-[#141413]"
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
