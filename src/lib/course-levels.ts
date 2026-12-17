import type { PricingCurrency } from "@/lib/course-pricing";

/**
 * Course levels (tiers).
 *
 * - Every course has at least Level 1: buying the course gets you Level 1.
 * - `courses.levels` (jsonb) lists the levels. Level 2+ carry an upgrade price:
 *   what an enrolled student pays to move up to that level.
 * - Each lesson in `courses.curriculum` has `level` (default 1).
 * - Each enrolment has `level`, plus per-person overrides set by the admin:
 *   `unlocked_lessons` (open even above their level) and `locked_lessons`
 *   (closed even within their level).
 */

export type CourseLevel = {
  rank: number;
  name: string;
  description?: string | null;
  price_ngn?: number | null;
  price_usd?: number | null;
  price_gbp?: number | null;
};

export type EnrollmentAccess = {
  level: number;
  unlocked_lessons: string[];
  locked_lessons: string[];
};

export const ENROLLMENT_ACCESS_COLUMNS = "level, unlocked_lessons, locked_lessons";

type LessonLike = { id: string; level?: number | string | null; [key: string]: unknown };
type SectionLike = { id: string; title?: string; lessons?: LessonLike[]; [key: string]: unknown };

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};

/** The course's levels, always starting with Level 1, sorted by rank, ranks 1..n. */
export function normalizeLevels(raw: unknown): CourseLevel[] {
  const list = Array.isArray(raw) ? raw : [];
  const cleaned: CourseLevel[] = list
    .filter((l): l is Record<string, unknown> => !!l && typeof l === "object")
    .map((l) => ({
      rank: Math.max(1, Math.round(num(l.rank) ?? 1)),
      name: String(l.name ?? "").trim(),
      description: l.description ? String(l.description) : null,
      price_ngn: num(l.price_ngn),
      price_usd: num(l.price_usd),
      price_gbp: num(l.price_gbp),
    }))
    .sort((a, b) => a.rank - b.rank);

  const byRank = new Map<number, CourseLevel>();
  for (const l of cleaned) if (!byRank.has(l.rank)) byRank.set(l.rank, l);
  if (!byRank.has(1)) byRank.set(1, { rank: 1, name: "Level 1" });

  return [...byRank.values()]
    .sort((a, b) => a.rank - b.rank)
    .map((l, i) => ({ ...l, rank: i + 1, name: l.name || `Level ${i + 1}` }));
}

export function levelName(levels: CourseLevel[], rank: number): string {
  return levels.find((l) => l.rank === rank)?.name ?? `Level ${rank}`;
}

export function lessonLevel(lesson: { level?: number | string | null }): number {
  const n = num(lesson.level);
  return n && n >= 1 ? Math.round(n) : 1;
}

export function normalizeAccess(row: Partial<EnrollmentAccess> | null | undefined): EnrollmentAccess {
  return {
    level: Math.max(1, Math.round(num(row?.level) ?? 1)),
    unlocked_lessons: Array.isArray(row?.unlocked_lessons) ? row!.unlocked_lessons.map(String) : [],
    locked_lessons: Array.isArray(row?.locked_lessons) ? row!.locked_lessons.map(String) : [],
  };
}

export type LessonAccess =
  | { open: true; reason: "level" | "unlocked" }
  | { open: false; reason: "upgrade"; requiredLevel: number }
  | { open: false; reason: "locked" };

export function lessonAccess(lesson: LessonLike, access: EnrollmentAccess): LessonAccess {
  if (access.locked_lessons.includes(lesson.id)) return { open: false, reason: "locked" };
  if (access.unlocked_lessons.includes(lesson.id)) return { open: true, reason: "unlocked" };
  const required = lessonLevel(lesson);
  if (required <= access.level) return { open: true, reason: "level" };
  return { open: false, reason: "upgrade", requiredLevel: required };
}

export function canOpenLesson(lesson: LessonLike, access: EnrollmentAccess): boolean {
  return lessonAccess(lesson, access).open;
}

/** What a student's browser receives for a lesson they cannot open: title only, no video/content. */
export type LockedLessonInfo = {
  locked: true;
  lock_reason: "upgrade" | "locked";
  required_level?: number;
  required_level_name?: string;
};

/**
 * The curriculum as a student may see it. Locked lessons keep their title,
 * type and duration (so the student sees what an upgrade gets them) but lose
 * video_url, content and anything else. Run this on the server only.
 */
export function curriculumForStudent(
  curriculum: unknown,
  access: EnrollmentAccess,
  levels: CourseLevel[],
): SectionLike[] {
  const sections = Array.isArray(curriculum) ? (curriculum as SectionLike[]) : [];
  return sections.map((s) => ({
    ...s,
    lessons: (s.lessons ?? []).map((l) => {
      const a = lessonAccess(l, access);
      if (a.open) return l;
      const info: LockedLessonInfo =
        a.reason === "upgrade"
          ? { locked: true, lock_reason: "upgrade", required_level: a.requiredLevel, required_level_name: levelName(levels, a.requiredLevel) }
          : { locked: true, lock_reason: "locked" };
      return {
        id: l.id,
        title: l.title,
        type: l.type,
        duration: l.duration,
        order: l.order,
        level: lessonLevel(l),
        ...info,
      };
    }),
  }));
}

/** Finds a lesson in the raw curriculum. */
export function findLesson(curriculum: unknown, lessonId: string): LessonLike | null {
  const sections = Array.isArray(curriculum) ? (curriculum as SectionLike[]) : [];
  for (const s of sections) for (const l of s.lessons ?? []) if (l.id === lessonId) return l;
  return null;
}

export function upgradePrice(level: CourseLevel | undefined, cur: PricingCurrency): number | null {
  if (!level) return null;
  const v = cur === "NGN" ? level.price_ngn : cur === "USD" ? level.price_usd : level.price_gbp;
  return v != null && v > 0 ? v : null;
}

/** The currency to charge an upgrade in: the preferred one if priced, else the first that is. */
export function upgradeCurrency(level: CourseLevel | undefined, preferred: PricingCurrency): PricingCurrency | null {
  if (upgradePrice(level, preferred) != null) return preferred;
  for (const cur of ["NGN", "USD", "GBP"] as const) if (upgradePrice(level, cur) != null) return cur;
  return null;
}
