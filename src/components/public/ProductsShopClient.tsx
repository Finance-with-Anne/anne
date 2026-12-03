"use client";

import { useState } from "react";
import { coursePriceInfo, formatMoney, type CoursePricing } from "@/lib/course-pricing";
import Link from "next/link";
import type { Product, ProductCategory } from "@/types";
import { useCart } from "@/contexts/CartContext";

type Currency = "NGN" | "USD" | "GBP";

interface Props {
  /** sale fields of courses, keyed by course id, so course products show their running sale price */
  courseSales?: Record<string, CoursePricing>;
  products: Product[];
  categories: ProductCategory[];
  currency: Currency;
  bookingSlugMap?: Record<string, string>;
}

function formatPrice(product: Product, currency: Currency): string {
  if (currency === "GBP" && product.price_gbp != null) return `£${product.price_gbp.toLocaleString()}`;
  if (currency === "USD" && product.price_usd != null) return `$${product.price_usd.toLocaleString()}`;
  if (product.price_ngn != null) return `₦${product.price_ngn.toLocaleString()}`;
  if (product.price_usd != null) return `$${product.price_usd.toLocaleString()}`;
  if (product.price_gbp != null) return `£${product.price_gbp.toLocaleString()}`;
  return "Free";
}

function rawPrice(product: Product, currency: Currency): number {
  if (currency === "GBP") return product.price_gbp ?? product.price_usd ?? product.price_ngn ?? product.price ?? 0;
  if (currency === "USD") return product.price_usd ?? product.price_ngn ?? product.price_gbp ?? product.price ?? 0;
  return product.price_ngn ?? product.price_usd ?? product.price_gbp ?? product.price ?? 0;
}

export default function ProductsShopClient({ products, categories, currency, bookingSlugMap = {}, courseSales = {} }: Props) {
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const { addItem } = useCart();

  const filtered = products.filter(p => {
    const matchCat = !activeCategory || p.category_id === activeCategory;
    const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const activeLabel = activeCategory
    ? (categories.find(c => c.id === activeCategory)?.name ?? "All")
    : "All";

  return (
    <div className="bg-white dark:bg-[#05090f] min-h-screen">

      {/* ── Page header banner ── */}
      <div className="relative overflow-hidden border-b border-[#0822C0]/10 dark:border-white/5 bg-gradient-to-br from-[#0822C0]/10 via-indigo-50 to-blue-100/70 dark:from-[#0822C0]/20 dark:via-[#05090f] dark:to-indigo-950/60">
        {/* decorative circles */}
        <div className="pointer-events-none absolute -top-16 -right-16 h-64 w-64 rounded-full bg-[#0822C0]/15 dark:bg-[#0822C0]/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-10 left-1/3 h-40 w-40 rounded-full bg-indigo-400/20 dark:bg-indigo-400/12 blur-2xl" />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0822C0]/20 bg-[#0822C0]/8 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-widest text-[#0822C0] dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-300 mb-4">
            Shop
          </span>
          <h1 className="text-3xl sm:text-4xl font-black text-gray-900 dark:text-white tracking-tight leading-tight">
            Products &amp; Services
          </h1>
          <p className="mt-2.5 text-gray-500 dark:text-white/40 text-sm max-w-lg leading-relaxed">
            Templates, ebooks, courses and coaching: everything you need to take control of your finances.
          </p>
        </div>
      </div>

      {/* ── Two-panel layout ── */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex gap-8 items-start">

          {/* ── Sidebar ── */}
          <aside className="hidden lg:flex flex-col w-48 shrink-0 sticky top-28">
            {/* Search */}
            <div className="relative mb-4">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400 dark:text-white/30" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                placeholder="Search..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full rounded-xl border border-gray-100 dark:border-white/5 bg-gray-50 dark:bg-white/5 pl-9 pr-3 py-2 text-xs text-gray-700 dark:text-white/60 placeholder-gray-400 dark:placeholder-white/20 focus:outline-none focus:border-[#0822C0]/40"
              />
            </div>

            {/* Category list */}
            <nav className="space-y-0.5">
              <button
                onClick={() => setActiveCategory(null)}
                className={`w-full text-left rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  activeCategory === null
                    ? "bg-[#0822C0]/10 text-[#0822C0] dark:bg-[#0822C0]/20 dark:text-blue-400"
                    : "text-gray-600 dark:text-white/40 hover:bg-gray-100 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-white"
                }`}
              >
                All
                <span className={`ml-2 text-xs ${activeCategory === null ? "text-[#0822C0]/60 dark:text-blue-400/60" : "text-gray-400 dark:text-white/20"}`}>
                  {products.length}
                </span>
              </button>

              {categories.map(cat => {
                const count = products.filter(p => p.category_id === cat.id).length;
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setActiveCategory(isActive ? null : cat.id)}
                    className={`w-full text-left flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-[#0822C0]/10 dark:bg-[#0822C0]/20"
                        : "text-gray-600 dark:text-white/40 hover:bg-gray-100 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-white"
                    }`}
                    style={isActive ? { color: cat.color } : {}}
                  >
                    <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                    <span className="flex-1 truncate">{cat.name}</span>
                    <span className={`text-xs shrink-0 ${isActive ? "opacity-60" : "text-gray-400 dark:text-white/20"}`}>{count}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* ── Main content ── */}
          <div className="flex-1 min-w-0">

            {/* Mobile category scroll */}
            <div className="flex lg:hidden gap-2 mb-6 overflow-x-auto pb-1 scrollbar-hide">
              <button
                onClick={() => setActiveCategory(null)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  activeCategory === null
                    ? "bg-[#0822C0] text-white"
                    : "bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-white/40"
                }`}
              >
                All
              </button>
              {categories.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(activeCategory === cat.id ? null : cat.id)}
                  className="shrink-0 flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors"
                  style={activeCategory === cat.id
                    ? { backgroundColor: cat.color, color: "#fff" }
                    : { backgroundColor: "transparent", border: "1px solid #e5e7eb", color: "#6b7280" }
                  }
                >
                  {cat.name}
                </button>
              ))}
            </div>

            {/* Section label */}
            <div className="flex items-center justify-between mb-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-white/30">
                {activeLabel} <span className="normal-case font-normal">({filtered.length} item{filtered.length !== 1 ? "s" : ""})</span>
              </p>
            </div>

            {filtered.length === 0 ? (
              <div className="py-24 text-center rounded-2xl border border-dashed border-gray-200 dark:border-white/5">
                <p className="text-sm text-gray-400 dark:text-white/20">No products found.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {filtered.map(product => {
                  const courseSale = product.source_type === "course" && product.source_id ? courseSales[product.source_id] : undefined;
                  const sale = courseSale ? coursePriceInfo(courseSale, currency) : null;
                  const priceStr = sale ? formatMoney(sale.amount, sale.currency) : formatPrice(product, currency);
                  const cat = product.category;
                  const isCourse = product.source_type === "course" && product.source_id;
                  const isTemplate = product.source_type === "template";
                  const isBooking = product.source_type === "booking";
                  const bookingSlug = isBooking && product.source_id ? bookingSlugMap[product.source_id] : null;
                  const bookingHref = bookingSlug ? `/booking/${bookingSlug}` : "/booking";
                  const salesPage = product.sales_page_url
                    ?? (isBooking ? bookingHref : null);
                  const cardHref = product.sales_page_url
                    ?? (isCourse ? `/courses/${product.source_id}` : null)
                    ?? (isBooking ? bookingHref : null)
                    ?? `/products-services/${product.id}`;
                  const Wrapper = ({ children }: { children: React.ReactNode }) => (
                    <Link href={cardHref} className="group relative rounded-2xl overflow-hidden block" style={{ aspectRatio: "4/3" }}>{children}</Link>
                  );
                  return (
                    <Wrapper key={product.id}>
                      {/* Background image / fallback */}
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div
                          className="absolute inset-0"
                          style={{ backgroundColor: cat?.color ? cat.color + "33" : "#0822C033" }}
                        />
                      )}

                      {/* Always-visible gradient + text */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                      {/* Category badge */}
                      {cat && (
                        <span
                          className="absolute top-3 left-3 rounded-full px-2.5 py-1 text-[10px] font-bold text-white uppercase tracking-wide"
                          style={{ backgroundColor: cat.color + "cc" }}
                        >
                          {cat.name}
                        </span>
                      )}

                      {/* Bottom info */}
                      <div className="absolute bottom-0 left-0 right-0 p-3 sm:p-4 transition-transform duration-300 sm:group-hover:-translate-y-12">
                        <p className="text-white font-bold text-sm sm:text-base leading-tight line-clamp-2">{product.name}</p>
                        <p className="text-white/70 text-xs mt-1 font-semibold">
                          {priceStr}
                          {sale?.onSale && <span className="ml-1.5 text-white/40 line-through font-normal">{formatMoney(sale.original, sale.currency)}</span>}
                        </p>
                      </div>

                      {/* CTA — always visible on mobile, hover-reveal on desktop */}
                      <div className="absolute bottom-0 left-0 right-0 px-3 sm:px-4 pb-3 sm:pb-4 flex gap-2 translate-y-0 sm:translate-y-full sm:group-hover:translate-y-0 transition-transform duration-300">
                        {isCourse ? (
                          <span className="flex-1 text-center rounded-xl bg-white text-gray-900 text-xs font-bold py-2.5">
                            Enroll Now
                          </span>
                        ) : isBooking ? (
                          <Link
                            href={bookingHref}
                            onClick={e => e.stopPropagation()}
                            className="flex-1 text-center rounded-xl bg-white text-gray-900 text-xs font-bold py-2.5 hover:bg-gray-50 transition-colors"
                          >
                            Book Now
                          </Link>
                        ) : isTemplate && salesPage ? (
                          <Link
                            href={`${salesPage}/checkout`}
                            onClick={e => e.stopPropagation()}
                            className="flex-1 text-center rounded-xl bg-white text-gray-900 text-xs font-bold py-2.5 hover:bg-gray-50 transition-colors"
                          >
                            Buy Now
                          </Link>
                        ) : (
                          <button
                            onClick={e => {
                              e.preventDefault();
                              addItem({
                                id: product.id,
                                name: product.name,
                                price: sale?.onSale && sale.amount != null ? sale.amount : rawPrice(product, currency),
                                currency: sale?.onSale ? sale.currency : currency,
                                image_url: product.image_url,
                              });
                            }}
                            className="flex-1 text-center rounded-xl bg-white text-gray-900 text-xs font-bold py-2.5 hover:bg-gray-50 transition-colors"
                          >
                            Add to Cart
                          </button>
                        )}
                        {salesPage ? (
                          <Link
                            href={salesPage}
                            onClick={e => e.stopPropagation()}
                            className="flex-1 text-center rounded-xl bg-white/20 backdrop-blur text-white text-xs font-bold py-2.5 border border-white/30 hover:bg-white/30 transition-colors"
                          >
                            {isCourse ? "View Course" : "Learn More"}
                          </Link>
                        ) : null}
                      </div>
                    </Wrapper>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
