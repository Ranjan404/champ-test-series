import { authed, fail, json } from "@/lib/api";
import { updateProgress } from "@/lib/store";
import { getTre4Set, parseTre4SetId, tre4SetCount, tre4Track } from "@/lib/tre4";
import { tre4SaveSchema } from "@/lib/schemas";
import { finalizeIfExpired, PRACTICE_SUBMIT_GRACE_MS, savePractice } from "@/lib/progress";

type Ctx = { params: Promise<{ id: string }> };

/** Save & Next / Previous / palette jump: stores the answers so far on the server. */
export const POST = authed<Ctx>(async (req, user, { params }) => {
  const setId = await parseTre4SetId((await params).id);
  const set = setId ? await getTre4Set(setId) : null;
  if (!set) return fail("Set not found.", 404);
  const body = tre4SaveSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail("Invalid answers.", 400);
  const total = await tre4SetCount();
  const result = await updateProgress(user.id, (p) => {
    const track = tre4Track(p);
    // Out of time: close the attempt with what was saved before (the save itself must not land, so no throw here).
    const expired = finalizeIfExpired(track, set, Date.now(), PRACTICE_SUBMIT_GRACE_MS, total);
    if (expired) return { expired: true as const, setId: expired.setId };
    savePractice(track, set, body.data);
    return { expired: false as const, savedAt: new Date().toISOString() };
  });
  return json(result, result.expired ? 409 : 200);
});
