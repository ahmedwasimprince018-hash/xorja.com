import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import catalogData from "./seed-catalog.json";
import { DEFAULT_SETTINGS } from "../src/lib/settings";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding XORJA database...");

  // 1. Seed AdminUser
  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@xorja.com";
  const adminPassword =
    process.env.SEED_ADMIN_PASSWORD || "XorjaAdmin!2026ChangeMe";
  const adminHash = await bcrypt.hash(adminPassword, 12);

  await prisma.adminUser.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: "XORJA Administrator",
      email: adminEmail,
      passwordHash: adminHash,
      role: "SUPER_ADMIN",
      isActive: true,
    },
  });

  // 2. Seed SiteSettings
  await prisma.siteSetting.upsert({
    where: { key: "store_config" },
    update: {},
    create: {
      key: "store_config",
      value: JSON.stringify(DEFAULT_SETTINGS),
    },
  });

  // 3. Seed Shipping Methods (from xorja/xorja info.md)
  const existingShipping = await prisma.shippingMethod.count();
  if (existingShipping === 0) {
    await prisma.shippingMethod.createMany({
      data: [
        {
          name: "Inside Dhaka Cash on Delivery",
          region: "DHAKA",
          cost: 80,
          estimatedDays: "24-48 hours",
          isActive: true,
        },
        {
          name: "Outside Dhaka Nationwide Courier",
          region: "OUTSIDE_DHAKA",
          cost: 130,
          estimatedDays: "2-4 business days",
          isActive: true,
        },
      ],
    });
  }

  // 4. Seed Categories (XORJA core + existing catalog categories)
  const xorjaCategories = [
    {
      name: "কোয়ালিটি ওয়ালেট",
      nameEn: "Quality Wallets",
      slug: "quality-wallets",
      description:
        "Crafted leather and everyday carry wallets by XORJA — built for durability, minimal style, and smart value.",
      image: "/uploads/xorja/combo-photo.jfif",
      sortOrder: 1,
    },
    {
      name: "প্রিমিয়াম পোশাক",
      nameEn: "Premium Clothing",
      slug: "premium-clothing",
      description:
        "Minimalist shirts and everyday essentials by XORJA, Dhaka. Designed for clean tailoring and lasting comfort.",
      image: "/uploads/xorja/model-01.jpg",
      sortOrder: 2,
    },
  ];

  const allCategories = [...xorjaCategories, ...catalogData.categories];
  const categoryMap = new Map<string, string>();

  for (const cat of allCategories) {
    const record = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        nameEn: cat.nameEn,
        description: cat.description,
        image: cat.image || null,
        sortOrder: cat.sortOrder,
      },
      create: {
        name: cat.name,
        nameEn: cat.nameEn,
        slug: cat.slug,
        description: cat.description,
        image: cat.image || null,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
    });
    categoryMap.set(cat.nameEn, record.id);
  }

  // 5. Seed XORJA Signature Products (from xorja/ folder)
  const walletsCatId = categoryMap.get("Quality Wallets")!;
  const clothingCatId = categoryMap.get("Premium Clothing")!;

  const xorjaProducts = [
    {
      name: "Long BlackForge Wallet",
      nameEn: "Long BlackForge Wallet",
      slug: "long-blackforge-wallet",
      sku: "XRJ-WLT-001",
      brand: "XORJA",
      categoryId: walletsCatId,
      shortDescription:
        "Full-grain pebbled black leather long wallet with smartphone & multiple card compartments. Cash on Delivery available across Bangladesh.",
      description:
        "XORJA Long BlackForge Wallet combines refined pebbled black texture with generous everyday organization. Designed to hold cards, cash, ID, and even a sleek smartphone securely while maintaining a sharp minimalist silhouette.",
      specifications: JSON.stringify([
        { label: "Brand", value: "XORJA" },
        { label: "Model", value: "Long BlackForge" },
        { label: "Color", value: "Matte Black" },
        { label: "Style", value: "Long Clutch / Bifold Organizer" },
        { label: "Delivery", value: "Dhaka ৳80 / Outside Dhaka ৳130" },
      ]),
      regularPrice: 1050,
      salePrice: null,
      priceAvailable: true,
      stock: 25,
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: true,
      images: [
        "/uploads/xorja/long-blackforge.jpg",
        "/uploads/xorja/long-blackforge-photo-02.png",
        "/uploads/xorja/combo-photo.jfif",
      ],
      variants: [
        {
          name: "Matte Black",
          sku: "XRJ-WLT-001-BLK",
          color: "Black",
          price: 1050,
          stock: 25,
          image: "/uploads/xorja/long-blackforge.jpg",
        },
      ],
    },
    {
      name: "New NEXFOLD Wallet",
      nameEn: "New NEXFOLD Wallet",
      slug: "new-nexfold-wallet",
      sku: "XRJ-WLT-002",
      brand: "XORJA",
      categoryId: walletsCatId,
      shortDescription:
        "Dual-tone geometric stitched bifold wallet by XORJA. Compact, slim profile with contrast stitching and signature XORJA crest.",
      description:
        "The New NEXFOLD Wallet brings a fresh dual-tone aesthetic with precision contrast stitching and embossed XORJA branding. Engineered for compact pocket carry without sacrificing card and note capacity.",
      specifications: JSON.stringify([
        { label: "Brand", value: "XORJA" },
        { label: "Model", value: "New NEXFOLD" },
        { label: "Style", value: "Slim Bifold Wallet" },
        { label: "Available Colorways", value: "Brown & Black, Navy & Charcoal" },
        { label: "Delivery", value: "Dhaka ৳80 / Outside Dhaka ৳130" },
      ]),
      regularPrice: 920,
      salePrice: null,
      priceAvailable: true,
      stock: 30,
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: true,
      images: [
        "/uploads/xorja/new-nexfold-wallet-photo-01.jpg",
        "/uploads/xorja/new-nexfold-wallet-photo-02.jpg",
        "/uploads/xorja/combo-photo.jfif",
      ],
      variants: [
        {
          name: "Cocoa Brown & Black",
          sku: "XRJ-WLT-002-BRN",
          color: "Brown / Black",
          price: 920,
          stock: 15,
          image: "/uploads/xorja/new-nexfold-wallet-photo-01.jpg",
        },
        {
          name: "Slate Navy & Olive Charcoal",
          sku: "XRJ-WLT-002-NVY",
          color: "Navy / Charcoal",
          price: 920,
          stock: 15,
          image: "/uploads/xorja/new-nexfold-wallet-photo-02.jpg",
        },
      ],
    },
    {
      name: "Deco Stitch Wallet (Deep Brown)",
      nameEn: "Deco Stitch Wallet (Deep Brown)",
      slug: "deco-stitch-wallet-deep-brown",
      sku: "XRJ-WLT-003",
      brand: "XORJA",
      categoryId: walletsCatId,
      shortDescription:
        "Deep brown bifold wallet featuring multi-row contrast horizontal stitching. Set price in admin or contact XORJA directly.",
      description:
        "The Deco Stitch Wallet in Deep Brown showcases signature multi-row horizontal contrast stitching over a rich espresso-brown leather finish. Crafted for daily durability and timeless classic style.",
      specifications: JSON.stringify([
        { label: "Brand", value: "XORJA" },
        { label: "Color", value: "Deep Brown" },
        { label: "Detail", value: "Multi-Row Contrast Stitching" },
      ]),
      regularPrice: 0,
      salePrice: null,
      priceAvailable: false,
      stock: 15,
      isFeatured: true,
      isNewArrival: false,
      isBestSeller: false,
      images: [
        "/uploads/xorja/deco-sitich--wallet-(-deep-brown).jpg",
        "/uploads/xorja/combo-photo.jfif",
      ],
      variants: [],
    },
    {
      name: "XORJA Mandarin Collar Long-Sleeve Shirt",
      nameEn: "XORJA Mandarin Collar Long-Sleeve Shirt",
      slug: "xorja-mandarin-collar-shirt",
      sku: "XRJ-CLT-001",
      brand: "XORJA",
      categoryId: clothingCatId,
      shortDescription:
        "Minimalist band-collar long-sleeve shirt in breathable cotton-linen blend. Available in White, Charcoal Black, Sky Blue & Deep Slate.",
      description:
        "Tailored for Dhaka's climate and smart everyday dressing, the XORJA Mandarin Collar Shirt features a clean band collar, half-placket button closure, and relaxed modern fit.",
      specifications: JSON.stringify([
        { label: "Brand", value: "XORJA" },
        { label: "Collar", value: "Mandarin / Band Collar" },
        { label: "Sleeve", value: "Full Sleeve" },
        { label: "Colors", value: "White, Charcoal Black, Sky Blue, Deep Slate" },
      ]),
      regularPrice: 0,
      salePrice: null,
      priceAvailable: false,
      stock: 20,
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: false,
      images: [
        "/uploads/xorja/model-01.jpg",
        "/uploads/xorja/shirt/shirt-01.jpg",
        "/uploads/xorja/shirt/05.jpg",
        "/uploads/xorja/shirt/07.jpg",
      ],
      variants: [
        {
          name: "Ivory White",
          sku: "XRJ-CLT-001-WHT",
          color: "White",
          stock: 5,
          image: "/uploads/xorja/model-01.jpg",
        },
        {
          name: "Charcoal Black",
          sku: "XRJ-CLT-001-BLK",
          color: "Charcoal Black",
          stock: 5,
          image: "/uploads/xorja/shirt/shirt-01.jpg",
        },
        {
          name: "Sky Blue",
          sku: "XRJ-CLT-001-BLU",
          color: "Sky Blue",
          stock: 5,
          image: "/uploads/xorja/shirt/05.jpg",
        },
        {
          name: "Deep Slate",
          sku: "XRJ-CLT-001-SLT",
          color: "Deep Slate",
          stock: 5,
          image: "/uploads/xorja/shirt/07.jpg",
        },
      ],
    },
    {
      name: "XORJA Blue Checkered Button-Down Shirt",
      nameEn: "XORJA Blue Checkered Button-Down Shirt",
      slug: "xorja-blue-checkered-shirt",
      sku: "XRJ-CLT-002",
      brand: "XORJA",
      categoryId: clothingCatId,
      shortDescription:
        "Crisp blue & white micro-checkered button-down long-sleeve shirt for smart casual and office wear.",
      description:
        "A versatile micro-checkered button-down shirt featuring a button-down collar, full front placket, and crisp woven texture suitable for work or weekend wear.",
      specifications: JSON.stringify([
        { label: "Brand", value: "XORJA" },
        { label: "Pattern", value: "Blue Micro-Check" },
        { label: "Collar", value: "Button-Down" },
      ]),
      regularPrice: 0,
      salePrice: null,
      priceAvailable: false,
      stock: 15,
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: false,
      images: ["/uploads/xorja/shirt/02.jpg"],
      variants: [],
    },
    {
      name: "XORJA Navy Textured Button-Down Shirt",
      nameEn: "XORJA Navy Textured Button-Down Shirt",
      slug: "xorja-navy-textured-shirt",
      sku: "XRJ-CLT-003",
      brand: "XORJA",
      categoryId: clothingCatId,
      shortDescription:
        "Deep navy woven shirt with subtle horizontal texture, chest pocket detail, and contrast inner collar trim.",
      description:
        "Tailored navy long-sleeve shirt with fine slub weave, buttoned chest pocket, and subtle polka-dot inner collar detailing.",
      specifications: JSON.stringify([
        { label: "Brand", value: "XORJA" },
        { label: "Color", value: "Deep Navy" },
        { label: "Sleeve", value: "Full Sleeve" },
      ]),
      regularPrice: 0,
      salePrice: null,
      priceAvailable: false,
      stock: 15,
      isFeatured: false,
      isNewArrival: false,
      isBestSeller: false,
      images: ["/uploads/xorja/shirt/03.jpg"],
      variants: [],
    },
    {
      name: "XORJA Black Camp-Collar Half-Sleeve Shirt",
      nameEn: "XORJA Black Camp-Collar Half-Sleeve Shirt",
      slug: "xorja-black-camp-collar-shirt",
      sku: "XRJ-CLT-004",
      brand: "XORJA",
      categoryId: clothingCatId,
      shortDescription:
        "Relaxed matte black crinkle-textured half-sleeve camp-collar shirt for effortless warm-weather layering.",
      description:
        "Designed with a relaxed resort camp collar and textured matte black fabric, offering breathable comfort and contemporary street-smart styling.",
      specifications: JSON.stringify([
        { label: "Brand", value: "XORJA" },
        { label: "Color", value: "Matte Black" },
        { label: "Sleeve", value: "Half Sleeve" },
      ]),
      regularPrice: 0,
      salePrice: null,
      priceAvailable: false,
      stock: 15,
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: false,
      images: ["/uploads/xorja/shirt/04.jpg"],
      variants: [],
    },
    {
      name: 'XORJA "I Love Mom" Raglan Baby T-Shirt',
      nameEn: 'XORJA "I Love Mom" Raglan Baby T-Shirt',
      slug: "xorja-i-love-mom-baby-tshirt",
      sku: "XRJ-CLT-005",
      brand: "XORJA",
      categoryId: clothingCatId,
      shortDescription:
        "Soft cotton long-sleeve raglan baby t-shirt in 4 cheerful colorways: Yellow/Navy, Black/Red, Pink/White & White/Black.",
      description:
        'Gentle, breathable cotton raglan full-sleeve baby t-shirt featuring an "I Love Mom" graphic print. Available in multiple bright contrast sleeve colorways.',
      specifications: JSON.stringify([
        { label: "Brand", value: "XORJA" },
        { label: "Category", value: "Baby & Kids Apparel" },
        { label: "Sleeve", value: "Full Raglan Sleeve" },
        { label: "Colorways", value: "Yellow/Navy, Black/Red, Pink/White, White/Black" },
      ]),
      regularPrice: 0,
      salePrice: null,
      priceAvailable: false,
      stock: 40,
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: false,
      images: [
        "/uploads/xorja/baby-t-shirt/02.jpg",
        "/uploads/xorja/baby-t-shirt/01.jpg",
        "/uploads/xorja/baby-t-shirt/03.jpg",
        "/uploads/xorja/baby-t-shirt/04.jpg",
        "/uploads/xorja/baby-t-shirt/05.jpg",
      ],
      variants: [
        {
          name: "Black & Red",
          sku: "XRJ-CLT-005-BLK",
          color: "Black / Red",
          stock: 10,
          image: "/uploads/xorja/baby-t-shirt/02.jpg",
        },
        {
          name: "Yellow & Navy",
          sku: "XRJ-CLT-005-YLW",
          color: "Yellow / Navy",
          stock: 10,
          image: "/uploads/xorja/baby-t-shirt/01.jpg",
        },
        {
          name: "Pink & White",
          sku: "XRJ-CLT-005-PNK",
          color: "Pink / White",
          stock: 10,
          image: "/uploads/xorja/baby-t-shirt/03.jpg",
        },
        {
          name: "White & Black",
          sku: "XRJ-CLT-005-WHT",
          color: "White / Black",
          stock: 10,
          image: "/uploads/xorja/baby-t-shirt/04.jpg",
        },
      ],
    },
  ];

  for (const prod of xorjaProducts) {
    const existing = await prisma.product.findUnique({
      where: { slug: prod.slug },
    });
    if (!existing) {
      await prisma.product.create({
        data: {
          name: prod.name,
          nameEn: prod.nameEn,
          slug: prod.slug,
          sku: prod.sku,
          brand: prod.brand,
          categoryId: prod.categoryId,
          shortDescription: prod.shortDescription,
          description: prod.description,
          specifications: prod.specifications,
          regularPrice: prod.regularPrice,
          salePrice: prod.salePrice,
          priceAvailable: prod.priceAvailable,
          stock: prod.stock,
          availability: prod.stock > 0 ? "IN_STOCK" : "OUT_OF_STOCK",
          isFeatured: prod.isFeatured,
          isNewArrival: prod.isNewArrival,
          isBestSeller: prod.isBestSeller,
          isPublished: true,
          seoTitle: `${prod.nameEn} | XORJA`,
          seoDescription: prod.shortDescription,
          images: {
            create: prod.images.map((url, idx) => ({
              url,
              alt: prod.nameEn,
              sortOrder: idx,
              isPrimary: idx === 0,
            })),
          },
          variants: {
            create: prod.variants,
          },
        },
      });
    }
  }

  // 6. Seed 78 Existing Catalog Products
  for (let i = 0; i < catalogData.products.length; i++) {
    const p = catalogData.products[i];
    const catId = categoryMap.get(p.categoryEn) || categoryMap.get("Dates")!;
    const existing = await prisma.product.findUnique({
      where: { slug: p.slug },
    });
    if (!existing) {
      const specs: Array<{ label: string; value: string }> = [
        { label: "Category", value: p.categoryEn },
      ];
      if (p.weight) {
        specs.push({
          label: "Weight / Pack",
          value: `${p.weight} ${p.weightUnit || ""}`.trim(),
        });
      }
      await prisma.product.create({
        data: {
          name: p.name,
          nameEn: p.nameEn,
          slug: p.slug,
          sku: p.sku,
          brand: "XORJA",
          categoryId: catId,
          shortDescription: p.shortDescription,
          description: p.description,
          specifications: JSON.stringify(specs),
          regularPrice: p.regularPrice,
          salePrice: p.salePrice,
          priceAvailable: p.priceAvailable,
          stock: p.stock,
          availability: p.stock > 0 ? "IN_STOCK" : "OUT_OF_STOCK",
          weight: p.weight,
          weightUnit: p.weightUnit,
          isFeatured: p.isFeatured,
          isNewArrival: i < 12,
          isBestSeller: p.isFeatured && p.salePrice !== null,
          isPublished: true,
          freeDelivery: p.freeDelivery,
          seoTitle: `${p.nameEn || p.name} | XORJA`,
          seoDescription: p.shortDescription || p.name,
          images: {
            create: p.images.map((url, idx) => ({
              url,
              alt: p.nameEn || p.name,
              sortOrder: idx,
              isPrimary: idx === 0,
            })),
          },
        },
      });
    }
  }

  // 7. Seed Banners
  const existingBanners = await prisma.banner.count();
  if (existingBanners === 0) {
    await prisma.banner.createMany({
      data: [
        {
          title: "Welcome to XORJA — Hold Your Style",
          subtitle:
            "Premium Clothing & Quality Wallets alongside curated daily essentials. Built in Dhaka for customers who want lasting quality without overpaying.",
          badgeText: "NEW SEASON • DHAKA, BANGLADESH",
          ctaText: "Explore Collection",
          ctaLink: "/products",
          imageUrl: "/uploads/xorja/cover-page.jpg",
          placement: "HERO",
          sortOrder: 1,
          isActive: true,
        },
        {
          title: "Crafted Everyday Wallets",
          subtitle:
            "Discover Long BlackForge (৳1,050) and New NEXFOLD (৳920) — precision stitched for clean carry.",
          badgeText: "SIGNATURE LEATHER GOODS",
          ctaText: "Shop Wallets",
          ctaLink: "/products?category=quality-wallets",
          imageUrl: "/uploads/xorja/combo-photo.jfif",
          placement: "PROMO_MID",
          sortOrder: 2,
          isActive: true,
        },
      ],
    });
  }

  // 8. Seed Editable CMS Pages
  const pages = [
    {
      slug: "about",
      title: "About XORJA",
      content: `<h2>Welcome to XORJA — Shop Smart, Shop Xorja.</h2>
<p>Based in Dhaka, Bangladesh, <strong>XORJA</strong> is built for customers who want premium quality without overpaying. We specialize in <strong>Premium Clothing &amp; Quality Wallets</strong> alongside a curated selection of dates, nuts &amp; seeds, pure ghee, fruits, medical essentials, and smart tools.</p>
<h3>Why Customers Trust XORJA</h3>
<ul>
  <li><strong>Smart Value:</strong> Honest pricing in BDT with carefully vetted craftsmanship and quality checks.</li>
  <li><strong>Nationwide Cash on Delivery:</strong> ৳80 inside Dhaka and ৳130 outside Dhaka.</li>
  <li><strong>24/7 Support:</strong> Direct assistance on WhatsApp &amp; Phone at 01577001381, email xorja.inbox@gmail.com, or via Facebook (@xorja).</li>
  <li><strong>Hassle-Free Returns:</strong> Transparent return and exchange policy for peace of mind.</li>
</ul>`,
      seoTitle: "About Us | XORJA",
      seoDescription:
        "Learn about XORJA — Premium Clothing, Quality Wallets & curated retail based in Dhaka, Bangladesh.",
    },
    {
      slug: "faq",
      title: "Frequently Asked Questions",
      content: `<h3>How do I place an order on XORJA?</h3>
<p>Browse our catalog, select your item and quantity, add it to your cart, and complete checkout with your delivery address in Bangladesh. No account is required for guest checkout, or you can register for order history and faster reorders.</p>
<h3>What are the delivery charges?</h3>
<p>Delivery inside Dhaka is <strong>৳80</strong> and outside Dhaka is <strong>৳130</strong> via Cash on Delivery.</p>
<h3>How can I contact XORJA?</h3>
<p>Call or message us on WhatsApp 24/7 at <strong>01577001381</strong>, email <strong>xorja.inbox@gmail.com</strong>, or message us on <a href="https://www.facebook.com/xorja">Facebook (@xorja)</a>.</p>
<h3>Are returns accepted?</h3>
<p>Yes, a return policy is available for damaged, defective, or mismatched items. Please inspect your parcel upon delivery and reach out within 48 hours.</p>`,
      seoTitle: "FAQ | XORJA",
      seoDescription: "Frequently asked questions about ordering, delivery, and returns at XORJA.",
    },
    {
      slug: "shipping-policy",
      title: "Shipping Policy",
      content: `<h2>Delivery Across Bangladesh</h2>
<p>XORJA delivers nationwide across all 64 districts of Bangladesh.</p>
<ul>
  <li><strong>Inside Dhaka:</strong> ৳80 Cash on Delivery (typically 24–48 hours).</li>
  <li><strong>Outside Dhaka:</strong> ৳130 Cash on Delivery via trusted courier partners (typically 2–4 business days).</li>
</ul>
<p>Products marked with Free Delivery qualify for zero shipping fees automatically at checkout.</p>`,
      seoTitle: "Shipping Policy | XORJA",
      seoDescription: "Nationwide shipping rates and delivery timelines from XORJA.",
    },
    {
      slug: "return-policy",
      title: "Return & Refund Policy",
      content: `<h2>Hassle-Free Return &amp; Exchange Policy</h2>
<p>Customer satisfaction is central to XORJA. If you receive a damaged, defective, or incorrect product, you may request a return or replacement.</p>
<ul>
  <li>Please check the product in front of the delivery rider whenever possible.</li>
  <li>Contact us within 48 hours at <strong>01577001381</strong> or <strong>xorja.inbox@gmail.com</strong> with your order number.</li>
  <li>Unused items in original packaging are eligible for exchange or refund once verified by our team.</li>
</ul>`,
      seoTitle: "Return & Refund Policy | XORJA",
      seoDescription: "XORJA return, exchange, and refund terms.",
    },
    {
      slug: "privacy-policy",
      title: "Privacy Policy",
      content: `<h2>Privacy Policy</h2>
<p>XORJA respects your privacy and protects your personal information. Data collected during checkout or account registration (name, phone number, email, and delivery address) is used strictly to fulfill orders, provide delivery updates, and support your requests.</p>
<p>We never sell customer data to third parties. Passwords are encrypted using strong salted hashing, and sessions use secure HTTP-only cookies.</p>`,
      seoTitle: "Privacy Policy | XORJA",
      seoDescription: "How XORJA handles and safeguards customer information.",
    },
    {
      slug: "terms",
      title: "Terms & Conditions",
      content: `<h2>Terms &amp; Conditions</h2>
<p>By accessing and placing orders on <strong>https://xorja.com</strong>, you agree to provide accurate contact and delivery details so our courier partners can complete delivery smoothly.</p>
<p>All prices are listed in Bangladeshi Taka (BDT). XORJA reserves the right to verify orders by phone prior to dispatch.</p>`,
      seoTitle: "Terms & Conditions | XORJA",
      seoDescription: "Terms of service for shopping on XORJA.",
    },
  ];

  for (const page of pages) {
    await prisma.page.upsert({
      where: { slug: page.slug },
      update: {},
      create: {
        ...page,
        isPublished: true,
      },
    });
  }

  console.log("XORJA seed completed successfully.");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
