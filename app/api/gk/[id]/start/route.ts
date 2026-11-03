import { authed, fail, json } from "@/lib/api";
import { updateProgress } from "@/lib/store";
import { getGkSet, parseGkSetId, gkSetCount, gkTrack } from "@/lib/gk";
import { finalizeIfExpired, startPractice } from "@/lib/progress";
import { buildPracticeStart } from "@/lib/test-state";

type Ctx = { params: Promise<{ id: string }> };

/** Starts the GK/GS set's timed attempt, or resumes the one in progress. Reports "completed" if time ran out meanwhile. */
export const POST = authed<Ctx>(async (_req, user, { params }) => {
  const setId = await parseGkSetId((await params).id);
  const set = setId ? await getGkSet(setId) : null;
  if (!set) return fail("Set not found.", 404);
  const total = await gkSetCount();
  const now = Date.now();
  const state = await updateProgress(user.id, (p) => {
    const track = gkTrack(p);
    finalizeIfExpired(track, set, now, 0, total);
    return buildPracticeStart(set, startPractice(track, set, now, total), now);
  });
  return json(state);
});
