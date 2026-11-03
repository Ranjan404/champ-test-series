import { json } from "@/lib/api";
import { setRoute, mutateTrack } from "@/lib/set-access";
import { finalizeIfExpired, startPractice } from "@/lib/progress";
import { buildPracticeStart } from "@/lib/test-state";

/**
 * Starts the GK/GS set's timed attempt, or resumes the one in progress. Reports "completed" if time ran out meanwhile.
 * Guests may only start the free preview set (see setRoute); their attempt is kept in a cookie, not the database.
 */
export const POST = setRoute("gk", async (_req, { set, access }) => {
  const now = Date.now();
  const state = await mutateTrack("gk", access, (track, total) => {
    finalizeIfExpired(track, set, now, 0, total);
    return buildPracticeStart(set, startPractice(track, set, now, total), now);
  });
  return json(state);
});
