import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { getProgress } from "@/lib/store";
import { getAllTre4Sets, getTre4Set, parseTre4SetId, tre4SetCount, tre4Track } from "@/lib/tre4";
import { buildSetReport } from "@/lib/report";
import { SetResultView } from "@/components/set-result-view";

type Props = { params: Promise<{ setId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `TRE4 Full Length Test ${(await params).setId} Result` };
}

export default async function Tre4ResultPage({ params }: Props) {
  const user = await requireUser();
  const setId = await parseTre4SetId((await params).setId);
  const set = setId ? await getTre4Set(setId) : null;
  if (!set) notFound();
  const track = tre4Track(await getProgress(user.id));
  if (track.sets[set.setId]?.status !== "completed") redirect(track.unlockedUpTo >= set.setId ? `/tre4/${set.setId}` : "/tre4");
  const total = await tre4SetCount();
  return <SetResultView r={buildSetReport(set, track, await getAllTre4Sets(), total)} pageBase="/tre4" apiBase="/api/tre4" label="TRE4 Full Length Tests" />;
}
