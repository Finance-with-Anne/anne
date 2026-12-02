export const DEFAULT_PASS_MARK = 70;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;

export type QuizQuestion = {
  question: string;
  options: string[];
  /** index into options */
  correct: number;
  /** optional note shown to the student after they submit */
  explanation?: string;
};

/** What students receive before submitting: no answers, no explanations. */
export type StudentQuizQuestion = { question: string; options: string[] };

export type QuizResultItem = {
  correct: number;
  chosen: number | null;
  isCorrect: boolean;
  explanation?: string;
};

export function blankQuestion(): QuizQuestion {
  return { question: "", options: ["", "", "", ""], correct: 0, explanation: "" };
}

export function trueFalseQuestion(): QuizQuestion {
  return { question: "", options: ["True", "False"], correct: 0, explanation: "" };
}

/** Coerces stored/legacy JSON into clean questions. */
export function normalizeQuestions(raw: unknown): QuizQuestion[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((q): q is Record<string, unknown> => !!q && typeof q === "object")
    .map(q => {
      const options = Array.isArray(q.options) ? q.options.map(o => String(o ?? "")) : [];
      const correct = Number.isInteger(q.correct) && (q.correct as number) >= 0 && (q.correct as number) < options.length ? (q.correct as number) : 0;
      const explanation = typeof q.explanation === "string" ? q.explanation : "";
      return { question: String(q.question ?? ""), options, correct, explanation };
    });
}

/** Returns an error message, or null when the quiz can be saved. */
export function validateQuestions(questions: QuizQuestion[]): string | null {
  if (!questions.length) return "Add at least one question.";
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const n = i + 1;
    if (!q.question.trim()) return `Question ${n} has no text.`;
    if (q.options.length < MIN_OPTIONS) return `Question ${n} needs at least ${MIN_OPTIONS} answers.`;
    if (q.options.some(o => !o.trim())) return `Question ${n} has an empty answer.`;
    if (q.correct < 0 || q.correct >= q.options.length) return `Pick the correct answer for question ${n}.`;
  }
  return null;
}

export function forStudent(questions: QuizQuestion[]): StudentQuizQuestion[] {
  return questions.map(q => ({ question: q.question, options: q.options }));
}

export function clampPassMark(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return DEFAULT_PASS_MARK;
  return Math.min(100, Math.max(0, Math.round(n)));
}

/** Pass mark lives on the lesson inside the course's curriculum JSON. */
export function passMarkFromCurriculum(curriculum: unknown, lessonId: string): number {
  if (!Array.isArray(curriculum)) return DEFAULT_PASS_MARK;
  for (const s of curriculum as { lessons?: { id?: string; pass_mark?: unknown }[] }[]) {
    const l = s?.lessons?.find(x => x?.id === lessonId);
    if (l) return l.pass_mark == null ? DEFAULT_PASS_MARK : clampPassMark(l.pass_mark);
  }
  return DEFAULT_PASS_MARK;
}
