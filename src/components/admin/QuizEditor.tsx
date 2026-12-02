"use client";

import { useEffect, useState } from "react";
import {
  blankQuestion, trueFalseQuestion, normalizeQuestions, validateQuestions,
  MAX_OPTIONS, MIN_OPTIONS, type QuizQuestion,
} from "@/lib/quiz";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

type Props = {
  courseId?: string;
  lessonId: string;
  dark: boolean;
  /** Pre-loaded questions (skip the fetch). */
  initialQuestions?: QuizQuestion[];
  /** Saves the course first when it doesn't exist yet; returns its id. */
  ensureCourseId?: () => Promise<string | undefined>;
  /** Pass mark controls, shown when provided (quiz lessons in the course builder). */
  passMark?: number;
  onPassMarkChange?: (v: number) => void;
  onSaved?: (questions: QuizQuestion[]) => void;
  onDeleted?: () => void;
};

export default function QuizEditor({
  courseId, lessonId, dark, initialQuestions, ensureCourseId, passMark, onPassMarkChange, onSaved, onDeleted,
}: Props) {
  const [questions, setQuestions] = useState<QuizQuestion[]>(initialQuestions?.length ? initialQuestions : [blankQuestion()]);
  const [hasSaved, setHasSaved] = useState(!!initialQuestions?.length);
  const [loading, setLoading] = useState(!initialQuestions && !!courseId);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [openExplain, setOpenExplain] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (initialQuestions || !courseId) return;
    let cancelled = false;
    fetch(`/api/courses/${courseId}/quizzes?edit=1`)
      .then(r => (r.ok ? r.json() : []))
      .then((all: { lesson_id: string; questions: unknown }[]) => {
        if (cancelled) return;
        const found = normalizeQuestions(all.find(q => q.lesson_id === lessonId)?.questions);
        if (found.length) { setQuestions(found); setHasSaved(true); }
        setLoading(false);
      })
      .catch(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [courseId, lessonId, initialQuestions]);

  const card = dark ? "bg-white/[0.03] border-white/8" : "bg-white border-gray-200";
  const text = dark ? "text-white/85" : "text-gray-800";
  const sub = dark ? "text-white/40" : "text-gray-500";
  const input = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none transition-colors ${dark ? "bg-white/5 border-white/8 text-white placeholder-white/20 focus:border-white/25" : "bg-white border-gray-200 text-gray-900 placeholder-gray-400 focus:border-gray-400"}`;
  const ghostBtn = `rounded-lg px-2 py-1 text-xs font-medium transition-colors ${dark ? "text-white/40 hover:text-white/80 hover:bg-white/5" : "text-gray-500 hover:text-gray-800 hover:bg-gray-100"}`;
  const outlineBtn = `inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${dark ? "border-white/10 text-white/70 hover:bg-white/5" : "border-gray-200 text-gray-700 hover:bg-gray-50"}`;

  function update(next: QuizQuestion[]) {
    setQuestions(next);
    setDirty(true);
    setStatus(null);
  }
  const setQ = (i: number, patch: Partial<QuizQuestion>) => update(questions.map((q, idx) => (idx === i ? { ...q, ...patch } : q)));

  function setOption(qi: number, oi: number, val: string) {
    const q = questions[qi];
    setQ(qi, { options: q.options.map((o, i) => (i === oi ? val : o)) });
  }
  function addOption(qi: number) {
    const q = questions[qi];
    if (q.options.length >= MAX_OPTIONS) return;
    setQ(qi, { options: [...q.options, ""] });
  }
  function removeOption(qi: number, oi: number) {
    const q = questions[qi];
    if (q.options.length <= MIN_OPTIONS) return;
    const options = q.options.filter((_, i) => i !== oi);
    const correct = q.correct === oi ? 0 : q.correct > oi ? q.correct - 1 : q.correct;
    setQ(qi, { options, correct });
  }
  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= questions.length) return;
    const next = [...questions];
    [next[i], next[j]] = [next[j], next[i]];
    update(next);
  }
  function duplicate(i: number) {
    const next = [...questions];
    next.splice(i + 1, 0, structuredClone(questions[i]));
    update(next);
  }
  function remove(i: number) {
    update(questions.length > 1 ? questions.filter((_, idx) => idx !== i) : [blankQuestion()]);
  }
  function toggleExplain(i: number) {
    setOpenExplain(s => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  }

  async function save() {
    const invalid = validateQuestions(questions);
    if (invalid) { setStatus({ kind: "err", text: invalid }); return; }
    setSaving(true);
    setStatus(null);
    const id = courseId ?? (await ensureCourseId?.());
    if (!id) {
      setSaving(false);
      setStatus({ kind: "err", text: "Add a course title first so the course can be saved." });
      return;
    }
    const res = await fetch(`/api/courses/${id}/quizzes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lesson_id: lessonId, questions }),
    });
    setSaving(false);
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setStatus({ kind: "err", text: d.error ?? "Could not save the quiz." });
      return;
    }
    setDirty(false);
    setHasSaved(true);
    setStatus({ kind: "ok", text: "Quiz saved" });
    onSaved?.(questions);
  }

  async function deleteQuiz() {
    if (!courseId || !confirm("Delete this quiz? Students' past attempts stay in your reports.")) return;
    await fetch(`/api/courses/${courseId}/quizzes`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lesson_id: lessonId }),
    });
    setQuestions([blankQuestion()]);
    setHasSaved(false);
    setDirty(false);
    setStatus({ kind: "ok", text: "Quiz deleted" });
    onDeleted?.();
  }

  if (loading) {
    return <div className={`rounded-xl border px-4 py-6 text-center text-xs ${card} ${sub}`}>Loading quiz…</div>;
  }

  return (
    <div className="space-y-3">
      {onPassMarkChange && (
        <div className={`flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 ${card}`}>
          <label className={`text-xs font-medium ${sub}`} htmlFor={`pass-${lessonId}`}>Pass mark</label>
          <div className="flex items-center gap-1.5">
            <input
              id={`pass-${lessonId}`}
              type="number" min={0} max={100} step={5}
              value={passMark ?? 70}
              onChange={e => onPassMarkChange(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
              className={`${input} w-20 py-1.5`}
            />
            <span className={`text-xs ${sub}`}>%</span>
          </div>
          <p className={`text-xs ${sub}`}>Students must score this to pass and complete the lesson. They can retry as often as they like.</p>
        </div>
      )}

      {questions.map((q, qi) => {
        const explainOpen = openExplain.has(qi) || !!q.explanation;
        return (
          <div key={qi} className={`rounded-xl border p-4 space-y-3 ${card}`}>
            <div className="flex items-center justify-between gap-2">
              <span className={`text-xs font-semibold uppercase tracking-wide ${sub}`}>Question {qi + 1}</span>
              <div className="flex items-center gap-0.5">
                <button type="button" onClick={() => move(qi, -1)} disabled={qi === 0} className={`${ghostBtn} disabled:opacity-30`} title="Move up" aria-label="Move up">↑</button>
                <button type="button" onClick={() => move(qi, 1)} disabled={qi === questions.length - 1} className={`${ghostBtn} disabled:opacity-30`} title="Move down" aria-label="Move down">↓</button>
                <button type="button" onClick={() => duplicate(qi)} className={ghostBtn}>Duplicate</button>
                <button type="button" onClick={() => remove(qi)} className={`${ghostBtn} hover:!text-red-500`}>Remove</button>
              </div>
            </div>

            <textarea
              rows={2}
              placeholder="Type the question…"
              value={q.question}
              onChange={e => setQ(qi, { question: e.target.value })}
              className={`${input} resize-y`}
            />

            <div className="space-y-2">
              <p className={`text-xs ${sub}`}>Answers: click the circle next to the correct one.</p>
              {q.options.map((opt, oi) => {
                const isCorrect = q.correct === oi;
                return (
                  <div key={oi} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQ(qi, { correct: oi })}
                      aria-label={isCorrect ? "Correct answer" : `Mark answer ${LETTERS[oi]} as correct`}
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-[10px] font-bold transition-colors ${
                        isCorrect ? "border-green-500 bg-green-500 text-white" : dark ? "border-white/20 text-white/40 hover:border-green-500" : "border-gray-300 text-gray-400 hover:border-green-500"
                      }`}
                    >
                      {isCorrect ? "✓" : LETTERS[oi]}
                    </button>
                    <input
                      value={opt}
                      onChange={e => setOption(qi, oi, e.target.value)}
                      placeholder={`Answer ${LETTERS[oi]}`}
                      className={`${input} ${isCorrect ? (dark ? "!border-green-500/50" : "!border-green-400") : ""}`}
                    />
                    {q.options.length > MIN_OPTIONS && (
                      <button type="button" onClick={() => removeOption(qi, oi)} className={`${ghostBtn} hover:!text-red-500`} aria-label={`Remove answer ${LETTERS[oi]}`}>✕</button>
                    )}
                  </div>
                );
              })}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {q.options.length < MAX_OPTIONS && (
                  <button type="button" onClick={() => addOption(qi)} className={ghostBtn}>+ Add answer</button>
                )}
                {!explainOpen && (
                  <button type="button" onClick={() => toggleExplain(qi)} className={ghostBtn}>+ Add explanation</button>
                )}
              </div>
            </div>

            {explainOpen && (
              <div>
                <label className={`mb-1 block text-xs font-medium ${sub}`}>Explanation <span className="font-normal">(shown to students after they submit)</span></label>
                <textarea
                  rows={2}
                  value={q.explanation ?? ""}
                  onChange={e => setQ(qi, { explanation: e.target.value })}
                  placeholder="Why this is the right answer…"
                  className={`${input} resize-y`}
                />
              </div>
            )}
          </div>
        );
      })}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => update([...questions, blankQuestion()])} className={outlineBtn}>+ Multiple choice</button>
          <button type="button" onClick={() => update([...questions, trueFalseQuestion()])} className={outlineBtn}>+ True / False</button>
        </div>
        <div className="flex items-center gap-3">
          {status && <span className={`text-xs ${status.kind === "ok" ? "text-green-500" : "text-red-500"}`}>{status.text}</span>}
          {!status && dirty && <span className={`text-xs ${sub}`}>Unsaved changes</span>}
          {hasSaved && courseId && (
            <button type="button" onClick={deleteQuiz} className={`${ghostBtn} hover:!text-red-500`}>Delete quiz</button>
          )}
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {saving ? "Saving…" : `Save quiz (${questions.length} question${questions.length === 1 ? "" : "s"})`}
          </button>
        </div>
      </div>
      <p className={`text-[11px] ${text} opacity-60`}>Quizzes save separately from the course. Click &ldquo;Save quiz&rdquo; when you finish.</p>
    </div>
  );
}
