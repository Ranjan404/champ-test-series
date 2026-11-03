import { getIronSession } from "iron-session";
import { cookies } from "next/headers";
import { sessionOptions } from "./session";
import { FREE_PREVIEW, type PreviewSection } from "./access-rules";
import type { PracticeTrack } from "./types";

// A guest's free preview attempt lives only in an encrypted, signed cookie (one per section), never in the database.
// iron-session seals it with SESSION_SECRET, so the guest can neither read the questions' answers from it nor change it.

/** A preview attempt is forgotten after this long (the test itself is 25 minutes). */
const PREVIEW_TTL_SECONDS = 2 * 60 * 60;

export const previewCookieName = (section: PreviewSection) => `cts_preview_${section}`;

interface PreviewCookie {
  /** Marks the cookie as a preview track, so another cookie sealed with the same secret is never mistaken for one. */
  kind?: "preview";
  track?: PracticeTrack;
}

function previewOptions(section: PreviewSection) {
  const base = sessionOptions();
  return { ...base, cookieName: previewCookieName(section), ttl: PREVIEW_TTL_SECONDS };
}

/**
 * The guest's track for the section, as the progress engine should see it: only the free set, unlocked,
 * and nothing past it (callers pass `guestTotal(section)` as the set count, so submitting never unlocks another set).
 * Attempt history is dropped: guests have no history.
 */
export function clean(section: PreviewSection, t: PracticeTrack | undefined): PracticeTrack {
  const id = FREE_PREVIEW[section];
  const sp = t?.sets?.[id];
  return { unlockedUpTo: id, sets: sp ? { [id]: sp } : {}, history: [] };
}

/** The set count guests see: the engine then treats the free set as the last one. */
export const guestTotal = (section: PreviewSection) => FREE_PREVIEW[section];

/** Reads the guest's preview track (works in server components, which cannot write cookies). */
export async function readGuestTrack(section: PreviewSection): Promise<PracticeTrack> {
  const s = await getIronSession<PreviewCookie>(await cookies(), previewOptions(section));
  return clean(section, s.kind === "preview" ? s.track : undefined);
}

/** Like updateProgress, for a guest: runs `fn` on the preview track and saves it back to the cookie. Route handlers only. */
export async function updateGuestTrack<T>(section: PreviewSection, fn: (track: PracticeTrack) => T): Promise<T> {
  const s = await getIronSession<PreviewCookie>(await cookies(), previewOptions(section));
  const track = clean(section, s.kind === "preview" ? s.track : undefined);
  const out = fn(track);
  s.kind = "preview";
  s.track = clean(section, track);
  await s.save();
  return out;
}

/** Forgets every preview attempt (on login and logout: a preview score is never carried into an account). */
export async function clearGuestPreviews() {
  const jar = await cookies();
  for (const section of Object.keys(FREE_PREVIEW) as PreviewSection[]) {
    if (jar.has(previewCookieName(section))) (await getIronSession<PreviewCookie>(jar, previewOptions(section))).destroy();
  }
}
