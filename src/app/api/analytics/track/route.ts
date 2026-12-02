import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import { classifySource, detectDevice, isBot } from "@/lib/analytics";

const ID_RE = /^[a-zA-Z0-9-]{8,64}$/;

export async function POST(req: NextRequest) {
  const ua = req.headers.get("user-agent") ?? "";
  if (isBot(ua)) return NextResponse.json({ id: null });

  const { allowed } = rateLimit(`analytics:${getClientIp(req)}`, 120, 10 * 60 * 1000);
  if (!allowed) return NextResponse.json({ id: null });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ id: null }, { status: 400 });
  }

  const visitorId = String(body.visitor_id ?? "");
  const sessionId = String(body.session_id ?? "");
  const path = String(body.path ?? "").slice(0, 300);
  if (!ID_RE.test(visitorId) || !ID_RE.test(sessionId) || !path.startsWith("/")) {
    return NextResponse.json({ id: null }, { status: 400 });
  }

  const referrer = typeof body.referrer === "string" ? body.referrer : "";
  const utm = (k: string) => (typeof body[k] === "string" ? String(body[k]).slice(0, 100) || null : null);
  const utmSource = utm("utm_source");
  const siteHost = req.nextUrl.host;

  let referrerHost: string | null = null;
  try {
    if (referrer) referrerHost = new URL(referrer).hostname.replace(/^www\./, "");
  } catch {}
  // Internal navigation is not a traffic source
  if (referrerHost && referrerHost === siteHost.replace(/^www\./, "")) referrerHost = null;

  const { data, error } = await supabaseAdmin
    .from("page_views")
    .insert({
      visitor_id: visitorId,
      session_id: sessionId,
      path,
      referrer_host: referrerHost,
      source: classifySource(referrerHost, utmSource, Boolean(body.paid_click)),
      utm_source: utmSource,
      utm_medium: utm("utm_medium"),
      utm_campaign: utm("utm_campaign"),
      country: req.headers.get("x-vercel-ip-country"),
      device: detectDevice(ua),
    })
    .select("id")
    .single();

  if (error) {
    console.error("analytics insert:", error.message);
    return NextResponse.json({ id: null }, { status: 500 });
  }
  return NextResponse.json({ id: data.id });
}
