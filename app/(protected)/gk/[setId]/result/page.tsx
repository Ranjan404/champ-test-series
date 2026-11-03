import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { getProgress } from "@/lib/store";
import { getAllGkSets, getGkSet, parseGkSetId, gkSetCount, gkTrack } from "@/lib/gk";
import { buildSetReport } from "@/lib/report";
import { SetResultView } from "@/components/set-result-view";

type Props = { params: Promise<{ setId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `GK/GS Set ${(await params).setId} Result` };
}

export default async function GkResultPage({ params }: Props) {
  const user = await requireUser();
  const setId = await parseGkSetId((await params).setId);
  const set = setId ? await getGkSet(setId) : null;
  if (!set) notFound();
  const track = gkTrack(await getProgress(user.id));
  if (track.sets[set.setId]?.status !== "completed") redirect(track.unlockedUpTo >= set.setId ? `/gk/${set.setId}` : "/gk");
  const total = await gkSetCount();
  return <SetResultView r={buildSetReport(set, track, await getAllGkSets(), total)} pageBase="/gk" apiBase="/api/gk" label="GK/GS" />;
}
