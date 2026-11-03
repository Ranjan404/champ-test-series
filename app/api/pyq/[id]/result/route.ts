import { fail, json } from "@/lib/api";
import { readTrack, SECTIONS, setRoute } from "@/lib/set-access";
import { buildSetReport } from "@/lib/report";

export const GET = setRoute("pyq", async (_req, { set, access }) => {
  const { track, total } = await readTrack("pyq", access);
  if (track.sets[set.setId]?.status !== "completed") return fail("Finish the set to see its result.", 409);
  return json(buildSetReport(set, track, await SECTIONS.pyq.all(), total));
});
