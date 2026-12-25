import { authed, fail, json } from "@/lib/api";
import { updateProgress } from "@/lib/store";
import { getTre4Set, parseTre4SetId, tre4SetCount, tre4Track } from "@/lib/tre4";
import { tre4SubmitSchema } from "@/lib/schemas";
import { submitPractice } from "@/lib/progress";

type Ctx = { params: Promise<{ id: string }> };

/** Scores the attempt. Correct answers and explanations are only revealed afterwards, on the result page. */
export const POST = authed<Ctx>(async (req, user, { params }) => {
  const setId = await parseTre4SetId((await params).id);
  const set = setId ? await getTre4Set(setId) : null;
  if (!set) return fail("Set not found.", 404);
  const body = tre4SubmitSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail("Invalid answers.", 400);
  const total = await tre4SetCount();
  return json(await updateProgress(user.id, (p) => submitPractice(tre4Track(p), set, body.data.answers, Date.now(), total)));
});
