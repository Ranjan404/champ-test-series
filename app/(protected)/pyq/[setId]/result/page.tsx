import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { readTrack, setAccess, SECTIONS } from "@/lib/set-access";
import { loginHref } from "@/lib/access-rules";
import { GuestBanner } from "@/components/guest-banner";
import { buildSetReport } from "@/lib/report";
import { SetResultView } from "@/components/set-result-view";

type Props = { params: Promise<{ setId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `PYQ Set ${(await params).setId} Result` };
}

export default async function PyqResultPage({ params }: Props) {
  const raw = (await params).setId;
  const setId = await SECTIONS.pyq.parse(raw);
  const access = await setAccess("pyq", setId ?? 0);
  if (!access) redirect(loginHref(`/pyq/${raw}/result`));
  const set = setId ? await SECTIONS.pyq.get(setId) : null;
  if (!set) notFound();
  const { track, total } = await readTrack("pyq", access);
  if (track.sets[set.setId]?.status !== "completed") redirect(track.unlockedUpTo >= set.setId ? `/pyq/${set.setId}` : "/pyq");
  const report = buildSetReport(set, track, await SECTIONS.pyq.all(), total);
  return (
    <>
      {access.kind === "guest" && <GuestBanner variant="result" />}
      <SetResultView r={report} pageBase="/pyq" apiBase="/api/pyq" label="PYQs" />
    </>
  );
}
