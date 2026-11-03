import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { readTrack, setAccess, SECTIONS } from "@/lib/set-access";
import { loginHref } from "@/lib/access-rules";
import { isUnlocked } from "@/lib/progress";
import { PracticeTest } from "@/components/practice-test-runner";

type Props = { params: Promise<{ setId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `PYQ Set ${(await params).setId}` };
}

export default async function PyqTestPage({ params }: Props) {
  const raw = (await params).setId;
  const setId = await SECTIONS.pyq.parse(raw);
  // Logged-out visitors may only open the free preview set; anything else goes to login and back here.
  const access = await setAccess("pyq", setId ?? 0);
  if (!access) redirect(loginHref(`/pyq/${raw}`));
  const set = setId ? await SECTIONS.pyq.get(setId) : null;
  if (!set) notFound();
  const { track, total } = await readTrack("pyq", access);
  if (!isUnlocked(track, set.setId, total)) redirect("/pyq");
  if (track.sets[set.setId]?.status === "completed") redirect(`/pyq/${set.setId}/result`);
  // The timer starts (or resumes) from the browser, so a link prefetch never starts it.
  return <PracticeTest key={set.setId} setId={set.setId} routes={{ apiBase: "/api/pyq", pageBase: "/pyq", label: "PYQ" }} />;
}
