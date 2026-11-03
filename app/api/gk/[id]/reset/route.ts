import { authed, fail, json } from "@/lib/api";
import { updateProgress } from "@/lib/store";
import { getGkSet, parseGkSetId, gkSetCount, gkTrack } from "@/lib/gk";
import { applyReset } from "@/lib/progress";

type Ctx = { params: Promise<{ id: string }> };

export const POST = authed<Ctx>(async (_req, user, { params }) => {
  const setId = await parseGkSetId((await params).id);
  if (!setId || !(await getGkSet(setId))) return fail("Set not found.", 404);
  const total = await gkSetCount();
  await updateProgress(user.id, (p) => applyReset(gkTrack(p), setId, total));
  return json({ ok: true });
});
