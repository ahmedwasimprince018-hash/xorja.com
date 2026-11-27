import { prisma } from "./prisma";

export interface StoreSettings {
  storeName: string;
  tagline: string;
  brandSubtitle: string;
  logoUrl: string;
  faviconUrl: string;
  currency: string;
  currencySymbol: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  openingHours: string;
  facebookUrl: string;
  facebookFollowers: string;
  deliveryDhakaCost: number;
  deliveryOutsideDhakaCost: number;
  announcementText: string;
  announcementActive: boolean;
  seoDefaultTitle: string;
  seoDefaultDescription: string;
  paymentMethods: {
    cod: boolean;
    sslcommerz: boolean;
    bkash: boolean;
    nagad: boolean;
  };
}

export const DEFAULT_SETTINGS: StoreSettings = {
  storeName: "XORJA",
  tagline: "Shop smart, shop Xorja.",
  brandSubtitle: "Hold your style",
  logoUrl: "/uploads/xorja/xorja-logo.jpg",
  faviconUrl: "/uploads/xorja/xorja-logo.jpg",
  currency: "BDT",
  currencySymbol: "৳",
  phone: "01577001381",
  whatsapp: "8801577001381",
  email: "xorja.inbox@gmail.com",
  address: "Dhaka, Bangladesh",
  openingHours: "24 Hours",
  facebookUrl: "https://www.facebook.com/xorja",
  facebookFollowers: "4.3K Followers on Facebook",
  deliveryDhakaCost: 80,
  deliveryOutsideDhakaCost: 130,
  announcementText:
    "Cash on Delivery across Bangladesh — Dhaka ৳80 | Outside Dhaka ৳130 • 24/7 Support: 01577001381",
  announcementActive: true,
  seoDefaultTitle: "XORJA — Premium Clothing, Quality Wallets & Essentials",
  seoDefaultDescription:
    "Welcome to XORJA. Shop smart, shop Xorja. Premium clothing, quality leather wallets, dates, nuts, and daily essentials delivered across Bangladesh.",
  paymentMethods: {
    cod: true,
    sslcommerz: false,
    bkash: false,
    nagad: false,
  },
};

export async function getStoreSettings(): Promise<StoreSettings> {
  if (process.env.DATABASE_URL?.includes("://build:build@localhost")) {
    return DEFAULT_SETTINGS;
  }
  try {
    const rows = await prisma.siteSetting.findMany();
    const map = new Map(rows.map((r) => [r.key, r.value]));
    const rawConfig = map.get("store_config");
    if (rawConfig) {
      const parsed = JSON.parse(rawConfig);
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        paymentMethods: {
          ...DEFAULT_SETTINGS.paymentMethods,
          ...(parsed.paymentMethods || {}),
        },
      };
    }
  } catch {
    // Fallback to defaults if DB not initialized
  }
  return DEFAULT_SETTINGS;
}
