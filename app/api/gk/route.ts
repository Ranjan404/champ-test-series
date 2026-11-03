import { authed, json } from "@/lib/api";
import { getProgress } from "@/lib/store";
import { getAllGkSets, gkSetCount, gkTrack } from "@/lib/gk";
import { buildSetList } from "@/lib/report";

export const GET = authed(async (_req, user) => {
  const [progress, sets, total] = await Promise.all([getProgress(user.id), getAllGkSets(), gkSetCount()]);
  const track = gkTrack(progress);
  return json({ unlockedUpTo: track.unlockedUpTo, sets: buildSetList(track, sets, total) });
});
