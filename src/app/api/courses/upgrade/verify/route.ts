import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { rateLimit, rateLimitResponse, getClientIp } from "@/lib/rate-limit";
import { verifyFlutterwaveTransaction, transactionSucceeded, chargeMatchesExpected } from "@/lib/flutterwave";

type FulfillResult = { ok: true; course_id: string; already_paid?: boolean } | { ok: false; status: number; error: string };

/**
 * Marks an upgrade order paid and raises the student's level on that course.
 * Used by the verify page and by the Flutterwave webhook (tx_ref "upgrade_<orderId>").
 */
export async function fulfillCourseUpgrade(orderId: string, transactionId: string | number): Promise<FulfillResult> {
  const { data: order } = await supabaseAdmin.from("orders").select("*").eq("id", orderId).maybeSingle();
  if (!order) return { ok: false, status: 404, error: "Order not found." };

  const item = Array.isArray(order.items) ? order.items[0] : null;
  if (!item || item.type !== "course_upgrade" || !item.course_id || !order.user_id) {
    return { ok: false, status: 400, error: "Not an upgrade order." };
  }
  const courseId = String(item.course_id);
  const level = Number(item.level);

  if (order.status !== "paid") {
    const flw = await verifyFlutterwaveTransaction(transactionId);
    if (!transactionSucceeded(flw)) return { ok: false, status: 400, error: "Payment not successful." };
    if (!chargeMatchesExpected(flw, { amount: order.total, currency: order.currency, txRef: order.tx_ref })) {
      return { ok: false, status: 400, error: "This transaction does not match the upgrade being paid for." };
    }
    await supabaseAdmin
      .from("orders")
      .update({ status: "paid", transaction_id: String(transactionId) })
      .eq("id", orderId);
  }

  // Raise (never lower) the level. Runs on repeat calls too, so a half-finished
  // earlier attempt still ends with the student upgraded.
  const { data: enrollment } = await supabaseAdmin
    .from("course_enrollments")
    .select("id, level")
    .eq("user_id", order.user_id)
    .eq("course_id", courseId)
    .maybeSingle();

  if (enrollment) {
    if ((enrollment.level ?? 1) < level) {
      await supabaseAdmin.from("course_enrollments").update({ level }).eq("id", enrollment.id);
    }
  } else {
    await supabaseAdmin
      .from("course_enrollments")
      .insert({ user_id: order.user_id, course_id: courseId, level, enrolled_at: new Date().toISOString() });
  }

  return { ok: true, course_id: courseId, already_paid: order.status === "paid" };
}

export async function POST(req: NextRequest) {
  const { allowed, retryAfterSeconds } = rateLimit(`verify:upgrade:${getClientIp(req)}`, 20, 10 * 60 * 1000);
  if (!allowed) return rateLimitResponse(retryAfterSeconds!);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  const { order_id, transaction_id } = await req.json();
  if (!order_id || !transaction_id) return NextResponse.json({ error: "Missing payment reference." }, { status: 400 });

  const { data: owner } = await supabaseAdmin.from("orders").select("user_id").eq("id", order_id).maybeSingle();
  if (!owner || owner.user_id !== user.id) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  const result = await fulfillCourseUpgrade(order_id, transaction_id);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ success: true, course_id: result.course_id });
}
