import { authed, fail, json } from "@/lib/api";
import { getProgress } from "@/lib/store";
import { getAllTre4Sets, getTre4Set, parseTre4SetId, tre4SetCount, tre4Track } from "@/lib/tre4";
import { buildSetReport } from "@/lib/report";

type Ctx = { params: Promise<{ id: string }> };

export const GET = authed<Ctx>(async (_req, user, { params }) => {
  const setId = await parseTre4SetId((await params).id);
  const set = setId ? await getTre4Set(setId) : null;
  if (!set) return fail("Set not found.", 404);
  const track = tre4Track(await getProgress(user.id));
  if (track.sets[set.setId]?.status !== "completed") return fail("Finish the set to see its result.", 409);
  return json(buildSetReport(set, track, await getAllTre4Sets(), await tre4SetCount()));
});
