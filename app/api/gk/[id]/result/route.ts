import { authed, fail, json } from "@/lib/api";
import { getProgress } from "@/lib/store";
import { getAllGkSets, getGkSet, parseGkSetId, gkSetCount, gkTrack } from "@/lib/gk";
import { buildSetReport } from "@/lib/report";

type Ctx = { params: Promise<{ id: string }> };

export const GET = authed<Ctx>(async (_req, user, { params }) => {
  const setId = await parseGkSetId((await params).id);
  const set = setId ? await getGkSet(setId) : null;
  if (!set) return fail("Set not found.", 404);
  const track = gkTrack(await getProgress(user.id));
  if (track.sets[set.setId]?.status !== "completed") return fail("Finish the set to see its result.", 409);
  return json(buildSetReport(set, track, await getAllGkSets(), await gkSetCount()));
});
