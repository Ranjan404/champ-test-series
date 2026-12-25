import { authed, json } from "@/lib/api";
import { getProgress } from "@/lib/store";
import { getAllTre4Sets, tre4SetCount, tre4Track } from "@/lib/tre4";
import { buildSetList } from "@/lib/report";

export const GET = authed(async (_req, user) => {
  const [progress, sets, total] = await Promise.all([getProgress(user.id), getAllTre4Sets(), tre4SetCount()]);
  const track = tre4Track(progress);
  return json({ unlockedUpTo: track.unlockedUpTo, sets: buildSetList(track, sets, total) });
});
