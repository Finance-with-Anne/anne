import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { forStudent, normalizeQuestions, validateQuestions } from "@/lib/quiz";

async function getUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

/** Same rule the admin area uses today: anyone who is not a student account. */
function isStaff(user: { user_metadata?: Record<string, unknown> } | null) {
  return !!user && user.user_metadata?.role !== "student";
}

async function isEnrolled(userId: string, courseId: string) {
  const { data } = await supabaseAdmin
    .from("course_enrollments")
    .select("course_id")
    .eq("user_id", userId)
    .eq("course_id", courseId)
    .maybeSingle();
  return !!data;
}

/**
 * Students get questions without the answers (answers come back after they submit).
 * The course builder passes ?edit=1 to get the full quiz.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const edit = req.nextUrl.searchParams.get("edit") === "1";
  if (edit && !isStaff(user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!edit && !(await isEnrolled(user.id, id)) && !isStaff(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data } = await supabaseAdmin
    .from("course_quizzes")
    .select("lesson_id, questions, updated_at")
    .eq("course_id", id);

  return NextResponse.json(
    (data ?? []).map(q => {
      const questions = normalizeQuestions(q.questions);
      return { lesson_id: q.lesson_id, updated_at: q.updated_at, questions: edit ? questions : forStudent(questions) };
    })
  );
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getUser();
  if (!isStaff(user)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { lesson_id, questions: raw } = await req.json();
  if (!lesson_id || !Array.isArray(raw)) {
    return NextResponse.json({ error: "lesson_id and questions are required" }, { status: 400 });
  }
  const questions = normalizeQuestions(raw).map(q => ({
    question: q.question.trim(),
    options: q.options.map(o => o.trim()),
    correct: q.correct,
    ...(q.explanation?.trim() ? { explanation: q.explanation.trim() } : {}),
  }));
  const invalid = validateQuestions(questions);
  if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });

  const { data, error } = await supabaseAdmin
    .from("course_quizzes")
    .upsert(
      { course_id: id, lesson_id, questions, updated_at: new Date().toISOString() },
      { onConflict: "course_id,lesson_id" }
    )
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getUser();
  if (!isStaff(user)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { lesson_id } = await req.json();
  const { error } = await supabaseAdmin
    .from("course_quizzes")
    .delete()
    .eq("course_id", id)
    .eq("lesson_id", lesson_id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
