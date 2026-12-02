import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_MS = 30 * 60 * 1000; // cap at 30 min so idle tabs don't skew averages

// Called with navigator.sendBeacon when a visitor leaves a page.
export async function POST(req: NextRequest) {
  let body: { id?: string; session_id?: string; duration_ms?: number };
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const { id, session_id, duration_ms } = body;
  if (!id || !UUID_RE.test(id) || !session_id || typeof duration_ms !== "number" || duration_ms < 0) {
    return new NextResponse(null, { status: 400 });
  }

  // session_id must match, so a random caller can't overwrite other rows
  await supabaseAdmin
    .from("page_views")
    .update({ duration_ms: Math.min(Math.round(duration_ms), MAX_MS) })
    .eq("id", id)
    .eq("session_id", session_id);

  return new NextResponse(null, { status: 204 });
}
