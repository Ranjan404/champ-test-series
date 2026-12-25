import { authed, fail, json } from "@/lib/api";
import { updateProgress } from "@/lib/store";
import { getTre4Set, parseTre4SetId, tre4SetCount, tre4Track } from "@/lib/tre4";
import { applyReset } from "@/lib/progress";

type Ctx = { params: Promise<{ id: string }> };

export const POST = authed<Ctx>(async (_req, user, { params }) => {
  const setId = await parseTre4SetId((await params).id);
  if (!setId || !(await getTre4Set(setId))) return fail("Set not found.", 404);
  const total = await tre4SetCount();
  await updateProgress(user.id, (p) => applyReset(tre4Track(p), setId, total));
  return json({ ok: true });
});
