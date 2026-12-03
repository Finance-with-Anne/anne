import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { rateLimit, rateLimitResponse, getClientIp } from "@/lib/rate-limit";
import { COURSE_PRICING_COLUMNS, coursePriceInfo, type PricingCurrency } from "@/lib/course-pricing";

const FLW_SECRET = process.env.FLW_SECRET_KEY ?? "";

export async function POST(req: NextRequest) {
  const { allowed, retryAfterSeconds } = rateLimit(`pay:course:${getClientIp(req)}`, 10, 10 * 60 * 1000);
  if (!allowed) return rateLimitResponse(retryAfterSeconds!);

  if (!FLW_SECRET) return NextResponse.json({ error: "Payment not configured." }, { status: 503 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const { courseId, currency } = await req.json();

  const { data: course } = await supabaseAdmin
    .from("courses")
    .select(`title, is_free, ${COURSE_PRICING_COLUMNS}`)
    .eq("id", courseId)
    .single();

  if (!course) return NextResponse.json({ error: "Course not found." }, { status: 404 });

  const wanted = String(currency ?? "NGN").toUpperCase();
  const preferred: PricingCurrency = wanted === "USD" || wanted === "GBP" ? wanted : "NGN";
  // Uses the sale price while a sale is running
  const { amount: price, currency: cur } = coursePriceInfo(course, preferred);
  if (!price) return NextResponse.json({ error: "Price not set for this currency." }, { status: 400 });

  const tx_ref = `course_${courseId}_${user.id.slice(0, 8)}_${Date.now()}`;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  const res = await fetch("https://api.flutterwave.com/v3/payments", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${FLW_SECRET}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      tx_ref,
      amount: price,
      currency: cur,
      redirect_url: `${siteUrl}/courses/verify?course_id=${courseId}`,
      customer: { email: user.email, name: user.email },
      meta: { course_id: courseId, user_id: user.id },
    }),
  });

  const json = await res.json();
  if (json.status !== "success") {
    return NextResponse.json({ error: json.message ?? "Payment init failed." }, { status: 500 });
  }

  return NextResponse.json({ payment_url: json.data.link });
}
