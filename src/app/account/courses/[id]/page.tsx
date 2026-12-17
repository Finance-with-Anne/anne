import { redirect } from "next/navigation";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lesson?: string }>;
}

/** Old player URL: the player lives at /learn/[courseId]. */
export default async function CoursePlayerPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { lesson } = await searchParams;
  redirect(`/learn/${id}${lesson ? `?lesson=${encodeURIComponent(lesson)}` : ""}`);
}
