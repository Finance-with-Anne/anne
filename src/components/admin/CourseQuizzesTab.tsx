"use client";

import { useEffect, useState } from "react";
import { useAdminTheme } from "@/lib/admin-theme";
import { normalizeQuestions, type QuizQuestion } from "@/lib/quiz";
import QuizEditor from "./QuizEditor";

interface Lesson {
  id: string;
  title: string;
  type?: string;
}

interface Section {
  id: string;
  title: string;
  lessons: Lesson[];
}

/** Attach a quiz to any lesson. Quiz-type lessons can also be edited right inside the Curriculum step. */
export default function CourseQuizzesTab({ courseId }: { courseId: string }) {
  const { dark } = useAdminTheme();
  const [allLessons, setAllLessons] = useState<Lesson[]>([]);
  const [quizMap, setQuizMap] = useState<Record<string, QuizQuestion[]>>({});
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Lesson | null>(null);

  const card = dark ? "bg-[#111318] border-white/5" : "bg-white border-gray-200";
  const tText = dark ? "text-white/80" : "text-gray-800";
  const tSub = dark ? "text-white/35" : "text-gray-400";
  const divider = dark ? "border-white/5" : "border-gray-100";

  useEffect(() => {
    (async () => {
      const [courseRes, quizzesRes] = await Promise.all([
        fetch(`/api/courses/${courseId}`),
        fetch(`/api/courses/${courseId}/quizzes?edit=1`),
      ]);
      const course = await courseRes.json();
      const quizzes: { lesson_id: string; questions: unknown }[] = quizzesRes.ok ? await quizzesRes.json() : [];
      const sections: Section[] = course.curriculum ?? [];
      setAllLessons(sections.flatMap(s => s.lessons ?? []));
      setQuizMap(Object.fromEntries(quizzes.map(q => [q.lesson_id, normalizeQuestions(q.questions)])));
      setLoading(false);
    })();
  }, [courseId]);

  if (loading) {
    return <div className={`rounded-2xl border py-14 text-center text-sm ${card} ${tSub}`}>Loading…</div>;
  }

  return (
    <div className="grid grid-cols-[220px_1fr] gap-4 min-h-[480px]">
      <div className={`rounded-2xl border overflow-hidden self-start ${card}`}>
        <div className={`px-3 py-2.5 border-b text-xs font-semibold uppercase tracking-wider ${dark ? "text-white/25 border-white/5" : "text-gray-400 border-gray-100"}`}>
          Lessons
        </div>
        {allLessons.length === 0 ? (
          <p className={`px-3 py-6 text-xs ${tSub}`}>No lessons yet.</p>
        ) : (
          allLessons.map(lesson => {
            const count = quizMap[lesson.id]?.length ?? 0;
            const isActive = selected?.id === lesson.id;
            return (
              <button
                key={lesson.id}
                onClick={() => setSelected(lesson)}
                className={`w-full flex items-center gap-2 px-3 py-2.5 text-left text-sm border-b last:border-b-0 transition-colors ${divider} ${
                  isActive
                    ? dark ? "bg-white/8 text-white" : "bg-brand/5 text-brand"
                    : dark ? "text-white/60 hover:bg-white/5 hover:text-white/80" : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                <span className="flex-1 line-clamp-2 leading-snug">{lesson.title || "Untitled lesson"}</span>
                {count > 0 ? (
                  <span className="shrink-0 rounded-full bg-green-500 px-1.5 py-0.5 text-[10px] font-semibold text-white" title={`${count} questions`}>{count}</span>
                ) : lesson.type === "quiz" ? (
                  <span className="shrink-0 rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-semibold text-white" title="Quiz lesson with no questions yet">0</span>
                ) : null}
              </button>
            );
          })
        )}
      </div>

      {!selected ? (
        <div className={`rounded-2xl border flex items-center justify-center ${card}`}>
          <p className={`text-sm ${tSub}`}>Select a lesson to add or edit its quiz.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className={`rounded-2xl border px-5 py-4 ${card}`}>
            <p className={`text-xs ${tSub}`}>Quiz for</p>
            <p className={`text-sm font-semibold mt-0.5 ${tText}`}>{selected.title || "Untitled lesson"}</p>
          </div>
          <QuizEditor
            key={selected.id}
            courseId={courseId}
            lessonId={selected.id}
            dark={dark}
            initialQuestions={quizMap[selected.id] ?? []}
            onSaved={qs => setQuizMap(m => ({ ...m, [selected.id]: qs }))}
            onDeleted={() => setQuizMap(m => { const n = { ...m }; delete n[selected.id]; return n; })}
          />
        </div>
      )}
    </div>
  );
}
