import { getSession } from "@/lib/session";
import { json } from "@/lib/api";
import { updateProgress } from "@/lib/store";
import { pauseAllPractice } from "@/lib/progress";
import { clearGuestPreviews } from "@/lib/preview";
import { isSameOrigin } from "@/lib/request-guard";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return json({ error: "Cross-site request refused." }, 403);
  const session = await getSession();
  // A Full Length Test left running stops its clock on logout.
  if (session.userId) {
    await updateProgress(session.userId, (p) => {
      if (p.fullLength) pauseAllPractice(p.fullLength);
      if (p.tre4) pauseAllPractice(p.tre4);
    }).catch(() => null);
  }
  session.destroy();
  await clearGuestPreviews();
  return json({ ok: true });
}
