import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import CoursePlayer from "@/components/account/CoursePlayer";
import { loadPlayerData } from "@/lib/server/course-player";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ lesson?: string; upgraded?: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { courseId } = await params;
  const { data } = await supabaseAdmin.from("courses").select("title").eq("id", courseId).maybeSingle();
  return { title: data?.title ? `${data.title} | Finance with Anne` : "Course Player" };
}

export default async function LearnPage({ params, searchParams }: Props) {
  const { courseId } = await params;
  const { lesson: activeLessonId, upgraded } = await searchParams;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");

  const data = await loadPlayerData(user, courseId);
  if (!data) {
    const { data: exists } = await supabaseAdmin.from("courses").select("id").eq("id", courseId).maybeSingle();
    if (!exists) notFound();
    redirect(`/courses/${courseId}`);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const allLessons: any[] = data.curriculum.flatMap((s) => s.lessons ?? []);
  const initialLesson =
    (activeLessonId && allLessons.find((l) => l.id === activeLessonId)) ||
    allLessons.find((l) => !l.locked) ||
    allLessons[0];

  return (
    <CoursePlayer
      courseId={data.course.id}
      courseTitle={data.course.title}
      thumbnailUrl={data.course.thumbnail_url}
      curriculum={data.curriculum}
      levels={data.levels}
      currentLevel={data.access.level}
      isPreview={data.isPreview}
      justUpgraded={upgraded === "1"}
      initialLessonId={initialLesson?.id ?? null}
      completedLessonIds={data.completedLessonIds}
      backHref="/account/courses"
    />
  );
}
