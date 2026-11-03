import { currentUser } from "./session";
import { getProgress, updateProgress } from "./store";
import { getAllPyqSets, getPyqSet, parsePyqSetId, pyqSetCount, pyqTrack } from "./pyq";
import { getAllGkSets, getGkSet, gkSetCount, gkTrack, parseGkSetId } from "./gk";
import { isFreePreview, type PreviewSection } from "./access-rules";
import { guestTotal, readGuestTrack, updateGuestTrack } from "./preview";
import { ProgressError } from "./progress";
import { fail } from "./api";
import { clientIp, isSameOrigin, rateLimit } from "./request-guard";
import type { PracticeTrack, Progress, QuestionSet } from "./types";

// PYQ and GK/GS sets can be taken by a logged-in user (progress in the database) or, for the section's free
// preview set only, by a guest (progress in an encrypted cookie). Pages and API routes ask here who is allowed.

export const SECTIONS: Record<
  PreviewSection,
  {
    parse: (raw: string) => Promise<number | null>;
    get: (id: number) => Promise<QuestionSet | null>;
    all: () => Promise<QuestionSet[]>;
    count: () => Promise<number>;
    track: (p: Progress) => PracticeTrack;
  }
> = {
  pyq: { parse: parsePyqSetId, get: getPyqSet, all: getAllPyqSets, count: pyqSetCount, track: pyqTrack },
  gk: { parse: parseGkSetId, get: getGkSet, all: getAllGkSets, count: gkSetCount, track: gkTrack },
};

export type Access = { kind: "user"; userId: string } | { kind: "guest" };

/** Who may use this set: the logged-in user, or a guest on the section's free preview set. Null means "log in first". */
export async function setAccess(section: PreviewSection, setId: number): Promise<Access | null> {
  const user = await currentUser();
  if (user) return { kind: "user", userId: user.id };
  return isFreePreview(section, setId) ? { kind: "guest" } : null;
}

/** The track and its set count as the progress engine should see them. A guest's track holds only the free set. */
export async function readTrack(section: PreviewSection, access: Access): Promise<{ track: PracticeTrack; total: number }> {
  if (access.kind === "guest") return { track: await readGuestTrack(section), total: guestTotal(section) };
  const [progress, total] = await Promise.all([getProgress(access.userId), SECTIONS[section].count()]);
  return { track: SECTIONS[section].track(progress), total };
}

/** Runs `fn` on the track and saves it: the user's progress in the database, or the guest's preview cookie. */
export async function mutateTrack<T>(section: PreviewSection, access: Access, fn: (track: PracticeTrack, total: number) => T): Promise<T> {
  if (access.kind === "guest") {
    const total = guestTotal(section);
    return updateGuestTrack(section, (t) => fn(t, total));
  }
  const total = await SECTIONS[section].count();
  return updateProgress(access.userId, (p) => fn(SECTIONS[section].track(p), total));
}

/** Guest calls per IP per minute. A whole test is about 30 calls (start, one save per question, submit, result). */
const GUEST_LIMIT_PER_MINUTE = 90;

type Ctx = { params: Promise<{ id: string }> };

/**
 * Wraps a PYQ / GK/GS set API route: refuses cross-site posts, finds the set, decides access
 * (logged-in user, or a guest on the free preview set) and rate-limits guests. Errors become JSON like `authed`.
 */
export function setRoute(
  section: PreviewSection,
  handler: (req: Request, ctx: { set: QuestionSet; access: Access }) => Promise<Response>,
) {
  return async (req: Request, { params }: Ctx) => {
    if (req.method !== "GET" && !isSameOrigin(req)) return fail("Cross-site request refused.", 403);
    try {
      const setId = await SECTIONS[section].parse((await params).id);
      const access = await setAccess(section, setId ?? 0);
      // Logged-out callers learn nothing about sets other than the free one: same answer whether or not the set exists.
      if (!access) return fail("Not logged in.", 401);
      const set = setId ? await SECTIONS[section].get(setId) : null;
      if (!set) return fail("Set not found.", 404);
      if (access.kind === "guest" && !rateLimit(`preview:${clientIp(req)}`, GUEST_LIMIT_PER_MINUTE, 60_000)) {
        return fail("Too many requests. Wait a minute and try again.", 429);
      }
      return await handler(req, { set, access });
    } catch (e) {
      if (e instanceof ProgressError) return fail(e.message, e.status);
      console.error(e);
      return fail("Something went wrong.", 500);
    }
  };
}
