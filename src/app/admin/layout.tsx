import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin Dashboard | XORJA",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-stone-100 text-[#141413]">{children}</div>;
}
