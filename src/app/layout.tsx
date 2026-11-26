import type { Metadata } from "next";
import "./globals.css";
import { StoreProvider } from "@/components/StoreProvider";
import { getStoreSettings } from "@/lib/settings";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getStoreSettings();
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://xorja.com";

  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: settings.seoDefaultTitle,
      template: `%s | ${settings.storeName}`,
    },
    description: settings.seoDefaultDescription,
    keywords: [
      "XORJA",
      "xorja.com",
      "Premium Clothing Bangladesh",
      "Quality Wallets Dhaka",
      "Online Shopping Bangladesh",
      "Shop smart shop Xorja",
    ],
    icons: {
      icon: settings.faviconUrl || "/uploads/xorja/xorja-logo.jpg",
      apple: settings.faviconUrl || "/uploads/xorja/xorja-logo.jpg",
    },
    openGraph: {
      type: "website",
      siteName: settings.storeName,
      title: settings.seoDefaultTitle,
      description: settings.seoDefaultDescription,
      url: baseUrl,
      images: [
        {
          url: "/uploads/xorja/cover-page.jpg",
          width: 1200,
          height: 630,
          alt: "XORJA — Premium Clothing & Quality Wallets",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: settings.seoDefaultTitle,
      description: settings.seoDefaultDescription,
      images: ["/uploads/xorja/cover-page.jpg"],
    },
    alternates: {
      canonical: baseUrl,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getStoreSettings();
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://xorja.com";

  const orgJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: settings.storeName,
    url: baseUrl,
    logo: `${baseUrl}${settings.logoUrl}`,
    email: settings.email,
    telephone: settings.phone,
    address: {
      "@type": "PostalAddress",
      addressLocality: "Dhaka",
      addressCountry: "BD",
    },
    sameAs: [settings.facebookUrl],
  };

  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#141413]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
        />
        <StoreProvider initialSettings={settings}>{children}</StoreProvider>
      </body>
    </html>
  );
}
