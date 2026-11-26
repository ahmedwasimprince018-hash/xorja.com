import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { StoreShell } from "@/components/StoreShell";
import { sanitizeRichText } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await prisma.page.findUnique({ where: { slug } });
  if (!page || !page.isPublished) return { title: "Not Found" };
  return {
    title: page.seoTitle || page.title,
    description: page.seoDescription || undefined,
  };
}

export default async function CmsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await prisma.page.findUnique({ where: { slug } });
  if (!page || !page.isPublished) {
    notFound();
  }

  return (
    <StoreShell>
      <section className="border-b border-[#E6E0D8] bg-[#F3EFE9] py-12">
        <div className="container-xorja max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B4513]">
            XORJA Information
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-[#141413]">
            {page.title}
          </h1>
        </div>
      </section>

      <section className="container-xorja max-w-3xl py-12">
        <div
          className="rounded-2xl border border-[#E6E0D8] bg-white p-6 sm:p-10 space-y-4 text-sm leading-relaxed text-[#68635D] [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-[#141413] [&_h2]:pt-2 [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-[#141413] [&_h3]:pt-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5 [&_strong]:text-[#141413] [&_a]:text-[#8B4513] [&_a]:underline"
          dangerouslySetInnerHTML={{ __html: sanitizeRichText(page.content) }}
        />
      </section>
    </StoreShell>
  );
}
