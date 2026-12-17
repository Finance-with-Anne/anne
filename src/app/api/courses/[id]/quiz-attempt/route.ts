import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { openLessonIds } from "@/lib/server/course-player";
import { normalizeQuestions, passMarkFromCurriculum, type QuizResultItem } from "@/lib/quiz";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: courseId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { lesson_id, answers } = await req.json();
  if (!lesson_id || !answers || typeof answers !== "object") {
    return NextResponse.json({ error: "lesson_id and answers are required" }, { status: 400 });
  }

  const [{ data: quiz }, { data: course }] = await Promise.all([
    supabaseAdmin.from("course_quizzes").select("questions").eq("course_id", courseId).eq("lesson_id", lesson_id).single(),
    supabaseAdmin.from("courses").select("curriculum").eq("id", courseId).single(),
  ]);
  if (!quiz) return NextResponse.json({ error: "Quiz not found" }, { status: 404 });

  const allowed = await openLessonIds(user, courseId, course?.curriculum);
  if (!allowed?.has(lesson_id)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const questions = normalizeQuestions(quiz.questions);
  const results: QuizResultItem[] = questions.map((q, i) => {
    const raw = (answers as Record<string, unknown>)[String(i)];
    const chosen = typeof raw === "number" ? raw : null;
    return {
      correct: q.correct,
      chosen,
      isCorrect: chosen === q.correct,
      ...(q.explanation ? { explanation: q.explanation } : {}),
    };
  });

  const score = results.filter(r => r.isCorrect).length;
  const total = questions.length;
  const passMark = passMarkFromCurriculum(course?.curriculum, lesson_id);
  const passed = total > 0 && (score / total) * 100 >= passMark;

  const { data, error } = await supabaseAdmin
    .from("quiz_attempts")
    .insert({ user_id: user.id, course_id: courseId, lesson_id, answers, score, total, passed })
    .select("id")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ id: data.id, score, total, passed, passMark, results });
}
