import { fail, json } from "@/lib/api";
import { setRoute, mutateTrack } from "@/lib/set-access";
import { pyqSaveSchema } from "@/lib/schemas";
import { finalizeIfExpired, PRACTICE_SUBMIT_GRACE_MS, savePractice } from "@/lib/progress";

/** Save & Next / Previous / palette jump: stores the answers so far on the server (or the guest's preview cookie). */
export const POST = setRoute("pyq", async (req, { set, access }) => {
  const body = pyqSaveSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail("Invalid answers.", 400);
  const result = await mutateTrack("pyq", access, (track, total) => {
    // Out of time: close the attempt with what was saved before (the save itself must not land, so no throw here).
    const expired = finalizeIfExpired(track, set, Date.now(), PRACTICE_SUBMIT_GRACE_MS, total);
    if (expired) return { expired: true as const, setId: expired.setId };
    savePractice(track, set, body.data);
    return { expired: false as const, savedAt: new Date().toISOString() };
  });
  return json(result, result.expired ? 409 : 200);
});
