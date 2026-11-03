import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { readTrack, setAccess, SECTIONS } from "@/lib/set-access";
import { loginHref } from "@/lib/access-rules";
import { isUnlocked } from "@/lib/progress";
import { PracticeTest } from "@/components/practice-test-runner";

type Props = { params: Promise<{ setId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `GK/GS Set ${(await params).setId}` };
}

export default async function GkTestPage({ params }: Props) {
  const raw = (await params).setId;
  const setId = await SECTIONS.gk.parse(raw);
  // Logged-out visitors may only open the free preview set; anything else goes to login and back here.
  const access = await setAccess("gk", setId ?? 0);
  if (!access) redirect(loginHref(`/gk/${raw}`));
  const set = setId ? await SECTIONS.gk.get(setId) : null;
  if (!set) notFound();
  const { track, total } = await readTrack("gk", access);
  if (!isUnlocked(track, set.setId, total)) redirect("/gk");
  if (track.sets[set.setId]?.status === "completed") redirect(`/gk/${set.setId}/result`);
  // The timer starts (or resumes) from the browser, so a link prefetch never starts it.
  return <PracticeTest key={set.setId} setId={set.setId} routes={{ apiBase: "/api/gk", pageBase: "/gk", label: "GK/GS" }} />;
}
