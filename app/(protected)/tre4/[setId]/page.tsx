import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { getProgress } from "@/lib/store";
import { getTre4Set, parseTre4SetId, tre4SetCount, tre4Track } from "@/lib/tre4";
import { isUnlocked } from "@/lib/progress";
import { PracticeTest } from "@/components/practice-test-runner";

type Props = { params: Promise<{ setId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `TRE4 Full Length Test ${(await params).setId}` };
}

export default async function Tre4TestPage({ params }: Props) {
  const user = await requireUser();
  const setId = await parseTre4SetId((await params).setId);
  const set = setId ? await getTre4Set(setId) : null;
  if (!set) notFound();
  const track = tre4Track(await getProgress(user.id));
  if (!isUnlocked(track, set.setId, await tre4SetCount())) redirect("/tre4");
  if (track.sets[set.setId]?.status === "completed") redirect(`/tre4/${set.setId}/result`);
  // The timer starts (or resumes) from the browser, so a link prefetch never starts it.
  return <PracticeTest key={set.setId} setId={set.setId} routes={{ apiBase: "/api/tre4", pageBase: "/tre4", label: "TRE4 Full Length" }} />;
}
