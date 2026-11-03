import { authed, fail, json } from "@/lib/api";
import { updateProgress } from "@/lib/store";
import { getGkSet, parseGkSetId, gkSetCount, gkTrack } from "@/lib/gk";
import { gkSubmitSchema } from "@/lib/schemas";
import { submitPractice } from "@/lib/progress";

type Ctx = { params: Promise<{ id: string }> };

/** Scores the attempt. Correct answers and explanations are only revealed afterwards, on the result page. */
export const POST = authed<Ctx>(async (req, user, { params }) => {
  const setId = await parseGkSetId((await params).id);
  const set = setId ? await getGkSet(setId) : null;
  if (!set) return fail("Set not found.", 404);
  const body = gkSubmitSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail("Invalid answers.", 400);
  const total = await gkSetCount();
  return json(await updateProgress(user.id, (p) => submitPractice(gkTrack(p), set, body.data.answers, Date.now(), total)));
});
