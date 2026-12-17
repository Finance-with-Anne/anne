import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { normalizeLevels } from "@/lib/course-levels";

/**
 * Admin sets what one student can open in one course: their level, plus
 * lessons unlocked or locked for them individually. Admin-only via proxy.
 * Body: { course_id, level, unlocked_lessons: string[], locked_lessons: string[] }
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const body = await req.json();
  const courseId = String(body.course_id ?? "");
  if (!courseId) return NextResponse.json({ error: "course_id is required" }, { status: 400 });

  const { data: course } = await supabaseAdmin.from("courses").select("curriculum, levels").eq("id", courseId).maybeSingle();
  if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });

  const maxLevel = normalizeLevels(course.levels).length;
  const level = Math.min(Math.max(1, Math.round(Number(body.level) || 1)), maxLevel);

  const lessonIds = new Set(
    (Array.isArray(course.curriculum) ? course.curriculum : [])
      .flatMap((s: { lessons?: { id: string }[] }) => s.lessons ?? [])
      .map((l: { id: string }) => l.id)
  );
  const clean = (v: unknown) =>
    [...new Set(Array.isArray(v) ? v.map(String) : [])].filter((id) => lessonIds.has(id));
  const unlocked = clean(body.unlocked_lessons);
  const locked = clean(body.locked_lessons).filter((id) => !unlocked.includes(id));

  const { data, error } = await supabaseAdmin
    .from("course_enrollments")
    .update({ level, unlocked_lessons: unlocked, locked_lessons: locked })
    .eq("user_id", userId)
    .eq("course_id", courseId)
    .select("level, unlocked_lessons, locked_lessons")
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "This person is not enrolled in that course" }, { status: 404 });
  return NextResponse.json(data);
}
