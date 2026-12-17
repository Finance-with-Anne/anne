import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** Files or links the admin drops in for one person. Admin-only via proxy. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const { title, url, kind, note } = await req.json();

  const cleanTitle = String(title ?? "").trim();
  const cleanUrl = String(url ?? "").trim();
  if (!cleanTitle || !cleanUrl) return NextResponse.json({ error: "Add a title and a link or file." }, { status: 400 });
  if (!/^https?:\/\//i.test(cleanUrl)) return NextResponse.json({ error: "The link must start with http:// or https://" }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data, error } = await supabaseAdmin
    .from("member_extras")
    .insert({
      user_id: userId,
      title: cleanTitle,
      url: cleanUrl,
      kind: kind === "file" || kind === "video" ? kind : "link",
      note: String(note ?? "").trim() || null,
      created_by: user?.id ?? null,
    })
    .select("id, title, url, kind, note, created_at")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const { id } = await req.json();
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  const { error } = await supabaseAdmin.from("member_extras").delete().eq("id", id).eq("user_id", userId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
