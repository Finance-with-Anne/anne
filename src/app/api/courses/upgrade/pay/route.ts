import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { rateLimit, rateLimitResponse, getClientIp } from "@/lib/rate-limit";
import { normalizeLevels, upgradeCurrency, upgradePrice } from "@/lib/course-levels";
import { enrollmentAccess } from "@/lib/server/course-player";
import type { PricingCurrency } from "@/lib/course-pricing";

const FLW_SECRET = process.env.FLW_SECRET_KEY ?? "";

/**
 * Starts a level upgrade for a student already enrolled in the course.
 * Writes a pending order first so the payment can be matched (and fulfilled by
 * the Flutterwave webhook) even if the student closes the tab.
 */
export async function POST(req: NextRequest) {
  const { allowed, retryAfterSeconds } = rateLimit(`pay:upgrade:${getClientIp(req)}`, 10, 10 * 60 * 1000);
  if (!allowed) return rateLimitResponse(retryAfterSeconds!);

  if (!FLW_SECRET) return NextResponse.json({ error: "Payment not configured." }, { status: 503 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });

  const { courseId, level, currency } = await req.json();
  const targetRank = Number(level);
  if (!courseId || !Number.isInteger(targetRank) || targetRank < 2) {
    return NextResponse.json({ error: "Choose a level to upgrade to." }, { status: 400 });
  }

  const access = await enrollmentAccess(user.id, courseId);
  if (!access) return NextResponse.json({ error: "Enrol in this course first." }, { status: 403 });
  if (access.level >= targetRank) return NextResponse.json({ error: "You already have this level." }, { status: 400 });

  const { data: course } = await supabaseAdmin
    .from("courses")
    .select("id, title, levels")
    .eq("id", courseId)
    .maybeSingle();
  if (!course) return NextResponse.json({ error: "Course not found." }, { status: 404 });

  const target = normalizeLevels(course.levels).find((l) => l.rank === targetRank);
  if (!target) return NextResponse.json({ error: "That level does not exist." }, { status: 404 });

  const wanted = String(currency ?? "NGN").toUpperCase();
  const preferred: PricingCurrency = wanted === "USD" || wanted === "GBP" ? wanted : "NGN";
  const cur = upgradeCurrency(target, preferred);
  const amount = cur ? upgradePrice(target, cur) : null;
  if (!cur || !amount) {
    return NextResponse.json({ error: "This level isn't for sale online yet. Message Anne to get access." }, { status: 400 });
  }

  const name = (user.user_metadata?.full_name as string | undefined) ?? (user.user_metadata?.name as string | undefined) ?? null;
  const { data: order, error: orderErr } = await supabaseAdmin
    .from("orders")
    .insert({
      user_id: user.id,
      email: user.email,
      name,
      items: [{
        id: course.id,
        name: `${course.title}: ${target.name}`,
        price: amount,
        qty: 1,
        currency: cur,
        type: "course_upgrade",
        course_id: course.id,
        level: target.rank,
      }],
      total: amount,
      currency: cur,
      status: "pending",
    })
    .select("id")
    .single();
  if (orderErr || !order) {
    console.error("Upgrade order error:", orderErr);
    return NextResponse.json({ error: "Could not start checkout." }, { status: 500 });
  }

  const tx_ref = `upgrade_${order.id}`;
  await supabaseAdmin.from("orders").update({ tx_ref }).eq("id", order.id);

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const res = await fetch("https://api.flutterwave.com/v3/payments", {
    method: "POST",
    headers: { Authorization: `Bearer ${FLW_SECRET}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      tx_ref,
      amount,
      currency: cur,
      redirect_url: `${siteUrl}/courses/upgrade/verify?order_id=${order.id}&course_id=${course.id}`,
      customer: { email: user.email, name: name ?? user.email },
      customizations: { title: "Finance with Anne", description: `${course.title}: ${target.name}` },
      meta: { order_id: order.id, course_id: course.id, level: target.rank, user_id: user.id },
    }),
  });

  const json = await res.json();
  if (json.status !== "success") {
    return NextResponse.json({ error: json.message ?? "Payment init failed." }, { status: 500 });
  }
  return NextResponse.json({ payment_url: json.data.link });
}
