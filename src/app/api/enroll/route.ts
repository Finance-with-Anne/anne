import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  // Verify the user is authenticated
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { courseId } = await request.json();
  if (!courseId) {
    return NextResponse.json({ error: "courseId required" }, { status: 400 });
  }

  // Self-enrolment is only for free courses. Paid courses are enrolled by the
  // payment verify route or by an admin, never by the student directly.
  const { data: course } = await supabaseAdmin
    .from("courses")
    .select("id, is_free, published")
    .eq("id", courseId)
    .maybeSingle();
  if (!course || !course.published) {
    return NextResponse.json({ error: "Course not found" }, { status: 404 });
  }
  if (!course.is_free) {
    return NextResponse.json({ error: "This course needs to be purchased first." }, { status: 402 });
  }

  // ignoreDuplicates: re-enrolling must not reset an existing enrolment's level.
  const { error } = await supabaseAdmin
    .from("course_enrollments")
    .upsert(
      { user_id: user.id, course_id: courseId, enrolled_at: new Date().toISOString() },
      { onConflict: "user_id,course_id", ignoreDuplicates: true }
    );

  if (error) {
    console.error("Enroll error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
