import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { verifyFlutterwaveTransaction, transactionSucceeded } from "@/lib/flutterwave";
import { rateLimit, rateLimitResponse, getClientIp } from "@/lib/rate-limit";
import { COURSE_PRICING_COLUMNS, acceptableCoursePrices, type PricingCurrency } from "@/lib/course-pricing";

const FLW_SECRET = process.env.FLW_SECRET_KEY ?? "";

export async function POST(req: NextRequest) {
  const { allowed, retryAfterSeconds } = rateLimit(`verify:course:${getClientIp(req)}`, 20, 10 * 60 * 1000);
  if (!allowed) return rateLimitResponse(retryAfterSeconds!);

  if (!FLW_SECRET) return NextResponse.json({ error: "Payment not configured." }, { status: 503 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const { course_id, transaction_id } = await req.json();

  const json = await verifyFlutterwaveTransaction(transaction_id);

  if (!transactionSucceeded(json)) {
    return NextResponse.json({ error: "Payment not successful." }, { status: 400 });
  }

  // courses/pay doesn't persist an order row, so tie this transaction back to
  // this specific course + user via its tx_ref, and recompute the expected
  // price so a cheap/reused transaction_id can't unlock an unrelated course.
  const expectedTxRefPrefix = `course_${course_id}_${user.id.slice(0, 8)}_`;
  if (!json.data?.tx_ref?.startsWith(expectedTxRefPrefix)) {
    return NextResponse.json({ error: "This transaction does not match this course." }, { status: 400 });
  }

  const { data: course } = await supabaseAdmin
    .from("courses")
    .select(`title, ${COURSE_PRICING_COLUMNS}`)
    .eq("id", course_id)
    .single();

  if (!course) return NextResponse.json({ error: "Course not found." }, { status: 404 });

  const cur = String(json.data.currency ?? "").toUpperCase();
  if (cur !== "NGN" && cur !== "USD" && cur !== "GBP") {
    return NextResponse.json({ error: "Unsupported payment currency." }, { status: 400 });
  }
  // Regular price, or the sale price if one is set (the buyer may have started paying just before a sale ended)
  const allowedPrices = acceptableCoursePrices(course, cur as PricingCurrency);
  const paidAmount = json.data.amount;

  if (!allowedPrices.length || typeof paidAmount !== "number" || !allowedPrices.some(p => Math.abs(paidAmount - p) <= 1)) {
    return NextResponse.json({ error: "Payment amount does not match this course's price." }, { status: 400 });
  }

  // Idempotent: check if already enrolled
  const { data: existing } = await supabaseAdmin
    .from("course_enrollments")
    .select("enrolled_at")
    .eq("user_id", user.id)
    .eq("course_id", course_id)
    .maybeSingle();

  const sale = {
    userId: user.id,
    email: user.email ?? "",
    name: (user.user_metadata?.full_name as string | undefined) ?? null,
    courseId: course_id as string,
    title: (course as { title?: string }).title ?? "Course",
    amount: paidAmount,
    currency: cur,
    txRef: json.data.tx_ref as string,
    transactionId: String(transaction_id),
  };

  if (existing) {
    await recordCourseOrder(sale);
    return NextResponse.json({ success: true });
  }

  const { error: enrollErr } = await supabaseAdmin
    .from("course_enrollments")
    .upsert(
      { user_id: user.id, course_id, enrolled_at: new Date().toISOString() },
      { onConflict: "user_id,course_id" }
    );

  if (enrollErr) {
    console.error("Enroll error:", enrollErr);
    return NextResponse.json({ error: "Enrollment failed." }, { status: 500 });
  }

  await recordCourseOrder(sale);
  return NextResponse.json({ success: true });
}

/**
 * Course checkouts pay Flutterwave directly, so write a paid `orders` row for the sale.
 * That is what Admin Orders, Reports and the dashboard count. One row per Flutterwave tx_ref.
 */
async function recordCourseOrder(sale: {
  userId: string; email: string; name: string | null; courseId: string; title: string;
  amount: number; currency: string; txRef: string; transactionId: string;
}) {
  const { data: already } = await supabaseAdmin.from("orders").select("id").eq("tx_ref", sale.txRef).maybeSingle();
  if (already) return;

  const { data: product } = await supabaseAdmin
    .from("products")
    .select("id")
    .eq("source_type", "course")
    .eq("source_id", sale.courseId)
    .limit(1)
    .maybeSingle();

  const { error } = await supabaseAdmin.from("orders").insert({
    user_id: sale.userId,
    email: sale.email,
    name: sale.name,
    items: [{
      id: product?.id ?? sale.courseId,
      name: sale.title,
      price: sale.amount,
      qty: 1,
      currency: sale.currency,
      type: "course",
      course_id: sale.courseId,
    }],
    total: sale.amount,
    currency: sale.currency,
    tx_ref: sale.txRef,
    transaction_id: sale.transactionId,
    status: "paid",
  });
  // The student is already enrolled; a failed bookkeeping row must not fail their checkout.
  if (error) console.error("Course order record error:", error);
}
