import { fail, json } from "@/lib/api";
import { setRoute, mutateTrack } from "@/lib/set-access";
import { pyqSubmitSchema } from "@/lib/schemas";
import { submitPractice } from "@/lib/progress";

/** Scores the attempt. Correct answers and explanations are only revealed afterwards, on the result page. */
export const POST = setRoute("pyq", async (req, { set, access }) => {
  const body = pyqSubmitSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail("Invalid answers.", 400);
  return json(await mutateTrack("pyq", access, (track, total) => submitPractice(track, set, body.data.answers, Date.now(), total)));
});
