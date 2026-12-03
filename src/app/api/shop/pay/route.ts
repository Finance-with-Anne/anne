import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { rateLimit, rateLimitResponse, getClientIp } from "@/lib/rate-limit";
import { COURSE_PRICING_COLUMNS, coursePriceInfo, type CoursePricing, type PricingCurrency } from "@/lib/course-pricing";

const FLW_SECRET = process.env.FLW_SECRET_KEY ?? "";

export async function POST(req: NextRequest) {
  const { allowed, retryAfterSeconds } = rateLimit(`pay:shop:${getClientIp(req)}`, 10, 10 * 60 * 1000);
  if (!allowed) return rateLimitResponse(retryAfterSeconds!);

  const { items, currency, name, email } = await req.json();

  if (!FLW_SECRET) return NextResponse.json({ error: "Payment not configured." }, { status: 503 });
  if (!items?.length) return NextResponse.json({ error: "Cart is empty." }, { status: 400 });
  if (!email) return NextResponse.json({ error: "Email required." }, { status: 400 });

  // Prices always come from the database, never from the browser's cart.
  const priced = await priceCart(items, currency);
  if ("error" in priced) return NextResponse.json({ error: priced.error }, { status: 400 });
  const { lines, total, currency: chargeCurrency } = priced;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: order, error: orderErr } = await supabaseAdmin
    .from("orders")
    .insert({
      user_id: user?.id ?? null,
      email,
      name: name || null,
      items: lines,
      total,
      currency: chargeCurrency,
      status: "pending",
    })
    .select("id")
    .single();

  if (orderErr || !order) {
    console.error("Order insert error:", orderErr);
    return NextResponse.json({ error: "Could not create order." }, { status: 500 });
  }

  const tx_ref = `order_${order.id}_${Date.now()}`;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  const res = await fetch("https://api.flutterwave.com/v3/payments", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${FLW_SECRET}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      tx_ref,
      amount: total,
      currency: chargeCurrency,
      redirect_url: `${siteUrl}/shop/verify?order_id=${order.id}`,
      customer: { email, name: name || email },
      meta: { order_id: order.id },
    }),
  });

  const json = await res.json();
  if (json.status !== "success") {
    return NextResponse.json({ error: json.message ?? "Payment init failed." }, { status: 500 });
  }

  await supabaseAdmin.from("orders").update({ tx_ref }).eq("id", order.id);

  return NextResponse.json({ payment_url: json.data.link, order_id: order.id });
}

type CartLine = { id: string; name: string; price: number; qty: number; currency: PricingCurrency; image_url: string | null };
type ProductRow = {
  id: string; name: string; price: number | null; price_ngn: number | null; price_usd: number | null; price_gbp: number | null;
  image_url: string | null; active: boolean | null; source_type: string | null; source_id: string | null;
};

const CURRENCIES: PricingCurrency[] = ["NGN", "USD", "GBP"];

function productPrice(p: ProductRow, cur: PricingCurrency, course?: CoursePricing): number | null {
  // Course products follow the course's own price, including a running sale.
  if (course) {
    const info = coursePriceInfo(course, cur);
    if (info.currency === cur && info.amount != null) return info.amount;
  }
  const v = cur === "NGN" ? p.price_ngn : cur === "USD" ? p.price_usd : p.price_gbp;
  return v != null ? Number(v) : null;
}

async function priceCart(
  rawItems: unknown,
  requested: unknown
): Promise<{ lines: CartLine[]; total: number; currency: PricingCurrency } | { error: string }> {
  if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 50) return { error: "Cart is empty." };

  const qtyById = new Map<string, number>();
  for (const i of rawItems as { id?: unknown; qty?: unknown }[]) {
    if (typeof i?.id !== "string") return { error: "Invalid cart item." };
    const qty = Math.floor(Number(i.qty));
    if (!Number.isFinite(qty) || qty < 1 || qty > 20) return { error: "Invalid quantity." };
    qtyById.set(i.id, (qtyById.get(i.id) ?? 0) + qty);
  }

  const { data: products } = await supabaseAdmin
    .from("products")
    .select("id, name, price, price_ngn, price_usd, price_gbp, image_url, active, source_type, source_id")
    .in("id", [...qtyById.keys()]);
  const rows = (products ?? []) as ProductRow[];
  if (rows.length !== qtyById.size || rows.some(r => r.active === false)) {
    return { error: "Some items in your cart are no longer available. Please refresh your cart." };
  }

  const courseIds = rows.filter(r => r.source_type === "course" && r.source_id).map(r => r.source_id as string);
  const courses = new Map<string, CoursePricing>();
  if (courseIds.length) {
    const { data } = await supabaseAdmin.from("courses").select(`id, is_free, ${COURSE_PRICING_COLUMNS}`).in("id", courseIds);
    for (const c of (data ?? []) as (CoursePricing & { id: string })[]) courses.set(c.id, c);
  }
  const courseFor = (r: ProductRow) => (r.source_type === "course" && r.source_id ? courses.get(r.source_id) : undefined);

  // Charge in the visitor's currency when every item has a price in it, otherwise in the first currency that does.
  const preferred = CURRENCIES.includes(requested as PricingCurrency) ? (requested as PricingCurrency) : "NGN";
  const order = [preferred, ...CURRENCIES.filter(c => c !== preferred)];
  const cur = order.find(c => rows.every(r => productPrice(r, c, courseFor(r)) != null));
  if (!cur) return { error: "These items can't be bought together in one currency. Please check out separately." };

  const lines: CartLine[] = rows.map(r => ({
    id: r.id,
    name: r.name,
    price: productPrice(r, cur, courseFor(r))!,
    qty: qtyById.get(r.id)!,
    currency: cur,
    image_url: r.image_url,
  }));
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  if (total <= 0) return { error: "Nothing to pay for in this cart." };
  return { lines, total, currency: cur };
}
