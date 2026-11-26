import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAF9F6] px-6 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#8B4513]">
        XORJA • 404
      </p>
      <h1 className="mt-3 text-5xl font-bold tracking-tight text-[#141413]">
        Page Not Found
      </h1>
      <p className="mt-3 max-w-md text-sm text-[#68635D]">
        The page you are looking for may have been moved or no longer exists.
      </p>
      <div className="mt-8 flex flex-wrap gap-3 justify-center">
        <Link
          href="/"
          className="rounded-full bg-[#141413] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#8B4513] transition"
        >
          Back to Home
        </Link>
        <Link
          href="/products"
          className="rounded-full border border-[#E6E0D8] bg-white px-6 py-2.5 text-sm font-medium text-[#141413] hover:border-[#141413] transition"
        >
          Browse Catalog
        </Link>
      </div>
    </div>
  );
}
