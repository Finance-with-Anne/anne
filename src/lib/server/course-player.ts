import "server-only";
import type { User } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isAdmin } from "@/lib/auth/roles";
import {
  ENROLLMENT_ACCESS_COLUMNS,
  canOpenLesson,
  curriculumForStudent,
  normalizeAccess,
  normalizeLevels,
  type CourseLevel,
  type EnrollmentAccess,
} from "@/lib/course-levels";

export type PlayerLevel = CourseLevel & { owned: boolean; upgradeable: boolean };

export type PlayerData = {
  course: { id: string; title: string; thumbnail_url: string | null };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  curriculum: any[];
  levels: PlayerLevel[];
  access: EnrollmentAccess;
  completedLessonIds: string[];
  isPreview: boolean;
};

/**
 * Everything the course player needs, with lessons above the student's level
 * stripped to their titles. Returns null when the user may not open the course
 * (not enrolled and not an admin) or the course does not exist.
 *
 * Curriculum is read with the service role because students' database role
 * cannot select that column: it holds every lesson's video link.
 */
export async function loadPlayerData(user: User, courseId: string): Promise<PlayerData | null> {
  const [{ data: enrollment }, { data: course }, { data: progress }] = await Promise.all([
    supabaseAdmin
      .from("course_enrollments")
      .select(`enrolled_at, ${ENROLLMENT_ACCESS_COLUMNS}`)
      .eq("user_id", user.id)
      .eq("course_id", courseId)
      .maybeSingle(),
    supabaseAdmin
      .from("courses")
      .select("id, title, thumbnail_url, curriculum, levels")
      .eq("id", courseId)
      .maybeSingle(),
    supabaseAdmin
      .from("lesson_progress")
      .select("lesson_id")
      .eq("user_id", user.id)
      .eq("course_id", courseId),
  ]);

  if (!course) return null;
  const levels = normalizeLevels(course.levels);
  const isPreview = !enrollment && isAdmin(user);
  if (!enrollment && !isPreview) return null;

  const access: EnrollmentAccess = isPreview
    ? { level: levels.length, unlocked_lessons: [], locked_lessons: [] }
    : normalizeAccess(enrollment);

  return {
    course: { id: course.id, title: course.title, thumbnail_url: course.thumbnail_url ?? null },
    curriculum: curriculumForStudent(course.curriculum, access, levels),
    levels: levels.map((l) => ({
      ...l,
      owned: l.rank <= access.level,
      upgradeable: l.rank > access.level && !!(l.price_ngn || l.price_usd || l.price_gbp),
    })),
    access,
    completedLessonIds: (progress ?? []).map((p) => p.lesson_id as string),
    isPreview,
  };
}

/** The student's enrolment access, or null if not enrolled. */
export async function enrollmentAccess(userId: string, courseId: string): Promise<EnrollmentAccess | null> {
  const { data } = await supabaseAdmin
    .from("course_enrollments")
    .select(ENROLLMENT_ACCESS_COLUMNS)
    .eq("user_id", userId)
    .eq("course_id", courseId)
    .maybeSingle();
  return data ? normalizeAccess(data) : null;
}

/** Lesson ids in this course the user may open (all of them for admins). */
export async function openLessonIds(user: User, courseId: string, curriculum?: unknown): Promise<Set<string> | null> {
  let cur = curriculum;
  if (cur === undefined) {
    const { data } = await supabaseAdmin.from("courses").select("curriculum").eq("id", courseId).maybeSingle();
    cur = data?.curriculum;
  }
  const sections = Array.isArray(cur) ? (cur as { lessons?: { id: string }[] }[]) : [];
  const all = sections.flatMap((s) => s.lessons ?? []);
  if (isAdmin(user)) return new Set(all.map((l) => l.id));
  const access = await enrollmentAccess(user.id, courseId);
  if (!access) return null;
  return new Set(all.filter((l) => canOpenLesson(l, access)).map((l) => l.id));
}

/**
 * A student's enrolments with each course's curriculum cut down to the lessons
 * they can open. For list pages (dashboard, My Courses, Files) that count
 * lessons or list lesson PDFs.
 */
export async function studentEnrollmentsWithOpenLessons(userId: string, courseColumns: string) {
  const { data } = await supabaseAdmin
    .from("course_enrollments")
    .select(`enrolled_at, completed_at, ${ENROLLMENT_ACCESS_COLUMNS}, course:courses(${courseColumns}, curriculum, levels)`)
    .eq("user_id", userId)
    .order("enrolled_at", { ascending: false });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ((data ?? []) as any[]).map((e) => {
    if (!e.course) return e;
    const access = normalizeAccess(e);
    const levels = normalizeLevels(e.course.levels);
    const curriculum = curriculumForStudent(e.course.curriculum, access, levels).map((s) => ({
      ...s,
      lessons: (s.lessons ?? []).filter((l) => !(l as { locked?: boolean }).locked),
    }));
    return { ...e, course: { ...e.course, curriculum } };
  });
}
