import { authed, fail, json } from "@/lib/api";
import { updateProgress } from "@/lib/store";
import { tre4SetCount, tre4Track, getTre4Set, parseTre4SetId } from "@/lib/tre4";
import { tre4SaveSchema } from "@/lib/schemas";
import { finalizeIfExpired, PRACTICE_SUBMIT_GRACE_MS, pausePractice } from "@/lib/progress";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Stops the timer: the candidate pressed Pause, left the page, switched apps or closed the tab (sent as a beacon).
 * Stores the answers on screen too, when they come with it.
 */
export const POST = authed<Ctx>(async (req, user, { params }) => {
  const setId = await parseTre4SetId((await params).id);
  const set = setId ? await getTre4Set(setId) : null;
  if (!set) return fail("Set not found.", 404);
  const body = tre4SaveSchema.safeParse(await req.json().catch(() => null));
  const total = await tre4SetCount();
  const result = await updateProgress(user.id, (p) => {
    const track = tre4Track(p);
    const expired = finalizeIfExpired(track, set, Date.now(), PRACTICE_SUBMIT_GRACE_MS, total);
    if (expired) return { expired: true as const, setId: expired.setId };
    pausePractice(track, set, body.success ? body.data : null);
    return { expired: false as const, pausedAt: new Date().toISOString() };
  });
  return json(result, result.expired ? 409 : 200);
});
