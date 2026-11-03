import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { readTrack, setAccess, SECTIONS } from "@/lib/set-access";
import { loginHref } from "@/lib/access-rules";
import { GuestBanner } from "@/components/guest-banner";
import { buildSetReport } from "@/lib/report";
import { SetResultView } from "@/components/set-result-view";

type Props = { params: Promise<{ setId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `GK/GS Set ${(await params).setId} Result` };
}

export default async function GkResultPage({ params }: Props) {
  const raw = (await params).setId;
  const setId = await SECTIONS.gk.parse(raw);
  const access = await setAccess("gk", setId ?? 0);
  if (!access) redirect(loginHref(`/gk/${raw}/result`));
  const set = setId ? await SECTIONS.gk.get(setId) : null;
  if (!set) notFound();
  const { track, total } = await readTrack("gk", access);
  if (track.sets[set.setId]?.status !== "completed") redirect(track.unlockedUpTo >= set.setId ? `/gk/${set.setId}` : "/gk");
  const report = buildSetReport(set, track, await SECTIONS.gk.all(), total);
  return (
    <>
      {access.kind === "guest" && <GuestBanner variant="result" />}
      <SetResultView r={report} pageBase="/gk" apiBase="/api/gk" label="GK/GS" />
    </>
  );
}
