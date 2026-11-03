import { json } from "@/lib/api";
import { setRoute, mutateTrack } from "@/lib/set-access";
import { applyReset } from "@/lib/progress";

export const POST = setRoute("gk", async (_req, { set, access }) => {
  await mutateTrack("gk", access, (track, total) => applyReset(track, set.setId, total));
  return json({ ok: true });
});
