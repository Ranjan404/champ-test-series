import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { getProgress } from "@/lib/store";
import { getGkSet, parseGkSetId, gkSetCount, gkTrack } from "@/lib/gk";
import { isUnlocked } from "@/lib/progress";
import { PracticeTest } from "@/components/practice-test-runner";

type Props = { params: Promise<{ setId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `GK/GS Set ${(await params).setId}` };
}

export default async function GkTestPage({ params }: Props) {
  const user = await requireUser();
  const setId = await parseGkSetId((await params).setId);
  const set = setId ? await getGkSet(setId) : null;
  if (!set) notFound();
  const track = gkTrack(await getProgress(user.id));
  if (!isUnlocked(track, set.setId, await gkSetCount())) redirect("/gk");
  if (track.sets[set.setId]?.status === "completed") redirect(`/gk/${set.setId}/result`);
  // The timer starts (or resumes) from the browser, so a link prefetch never starts it.
  return <PracticeTest key={set.setId} setId={set.setId} routes={{ apiBase: "/api/gk", pageBase: "/gk", label: "GK/GS" }} />;
}
