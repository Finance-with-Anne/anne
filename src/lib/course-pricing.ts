export type PricingCurrency = "NGN" | "USD" | "GBP";

/** The price + sale fields a course row carries. */
export type CoursePricing = {
  price?: number | null;
  price_ngn?: number | null;
  price_usd?: number | null;
  price_gbp?: number | null;
  sale_price_ngn?: number | null;
  sale_price_usd?: number | null;
  sale_price_gbp?: number | null;
  sale_starts_at?: string | null;
  sale_ends_at?: string | null;
  is_free?: boolean | null;
};

export const COURSE_PRICING_COLUMNS =
  "price, price_ngn, price_usd, price_gbp, sale_price_ngn, sale_price_usd, sale_price_gbp, sale_starts_at, sale_ends_at";

const SYMBOL: Record<PricingCurrency, string> = { NGN: "₦", USD: "$", GBP: "£" };

export function regularPrice(c: CoursePricing, cur: PricingCurrency): number | null {
  if (cur === "NGN") return c.price_ngn ?? null;
  if (cur === "USD") return c.price_usd ?? null;
  return c.price_gbp ?? c.price ?? null;
}

export function salePriceFor(c: CoursePricing, cur: PricingCurrency): number | null {
  const v = cur === "NGN" ? c.sale_price_ngn : cur === "USD" ? c.sale_price_usd : c.sale_price_gbp;
  return v != null && v > 0 ? v : null;
}

/** True when the sale window covers `now` (an empty start or end means open-ended). */
export function saleWindowOpen(c: CoursePricing, now: Date = new Date()): boolean {
  const start = c.sale_starts_at ? new Date(c.sale_starts_at) : null;
  const end = c.sale_ends_at ? new Date(c.sale_ends_at) : null;
  if (start && now < start) return false;
  if (end && now > end) return false;
  return true;
}

export type PriceInfo = {
  currency: PricingCurrency;
  /** what the buyer pays now */
  amount: number | null;
  /** the normal price, set only when a sale is running */
  original: number | null;
  onSale: boolean;
  percentOff: number;
  saleEndsAt: string | null;
};

/** Which currency a course is actually shown/charged in when the visitor's currency has no price. */
export function resolveCurrency(c: CoursePricing, preferred: PricingCurrency): PricingCurrency {
  if (regularPrice(c, preferred) != null) return preferred;
  for (const cur of ["NGN", "USD", "GBP"] as const) if (regularPrice(c, cur) != null) return cur;
  return preferred;
}

export function coursePriceInfo(c: CoursePricing, preferred: PricingCurrency, now: Date = new Date()): PriceInfo {
  const currency = resolveCurrency(c, preferred);
  const regular = regularPrice(c, currency);
  const sale = salePriceFor(c, currency);
  const onSale = !c.is_free && regular != null && sale != null && sale < regular && saleWindowOpen(c, now);
  return {
    currency,
    amount: onSale ? sale : regular,
    original: onSale ? regular : null,
    onSale,
    percentOff: onSale && regular ? Math.round((1 - sale! / regular) * 100) : 0,
    saleEndsAt: onSale ? c.sale_ends_at ?? null : null,
  };
}

/** Prices a payment for this course may legitimately have been charged at (regular, and the sale price if one is set). */
export function acceptableCoursePrices(c: CoursePricing, cur: PricingCurrency): number[] {
  return [regularPrice(c, cur), salePriceFor(c, cur)].filter((v): v is number => v != null && v > 0);
}

export function formatMoney(amount: number | null, currency: PricingCurrency): string {
  if (amount == null || amount <= 0) return "Free";
  return `${SYMBOL[currency]}${amount.toLocaleString()}`;
}
