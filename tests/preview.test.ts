import { describe, expect, it } from "vitest";
import { BROWSE_PAGES, FREE_PREVIEW, isFreePreview, isPublicPage, loginHref, safeNextPath } from "@/lib/access-rules";
import { clean, guestTotal } from "@/lib/preview";
import { isSameOrigin, rateLimit } from "@/lib/request-guard";
import { applyReset, isUnlocked, startPractice, submitPractice } from "@/lib/progress";
import { buildSetReport } from "@/lib/report";
import { getAllPyqSets, getPyqSet } from "@/lib/pyq";
import { getGkSet } from "@/lib/gk";
import type { OptionKey } from "@/lib/types";

describe("free preview rules", () => {
  it("only one set per section is free", () => {
    expect(isFreePreview("pyq", FREE_PREVIEW.pyq)).toBe(true);
    expect(isFreePreview("gk", FREE_PREVIEW.gk)).toBe(true);
    expect(isFreePreview("pyq", FREE_PREVIEW.pyq + 1)).toBe(false);
    expect(isFreePreview("gk", FREE_PREVIEW.gk + 1)).toBe(false);
    expect(isFreePreview("pyq", 0)).toBe(false);
  });

  it("public pages: login, the set lists and the free sets only (default deny)", () => {
    expect(isPublicPage("/login")).toBe(true);
    for (const p of BROWSE_PAGES) expect(isPublicPage(p)).toBe(true);
    expect(isPublicPage(`/pyq/${FREE_PREVIEW.pyq}`)).toBe(true);
    expect(isPublicPage(`/pyq/${FREE_PREVIEW.pyq}/result`)).toBe(true);
    expect(isPublicPage(`/gk/${FREE_PREVIEW.gk}`)).toBe(true);
    expect(isPublicPage(`/gk/${FREE_PREVIEW.gk}/result`)).toBe(true);

    for (const p of [
      "/",
      "/dashboard",
      `/pyq/${FREE_PREVIEW.pyq + 1}`,
      `/gk/${FREE_PREVIEW.gk + 1}/result`,
      "/pyq/01",
      "/practice/1",
      "/practice/1/result",
      "/full-length/1",
      "/tre4/1",
      "/daily/test",
      "/daily/result",
      "/some-new-page",
      "/pyq/1/extra",
    ]) {
      expect(isPublicPage(p), p).toBe(false);
    }
  });
});

describe("safe return link after login", () => {
  it("keeps same-site paths", () => {
    expect(safeNextPath("/pyq/3")).toBe("/pyq/3");
    expect(safeNextPath("/daily/result?date=2026-11-04&attempt=2")).toBe("/daily/result?date=2026-11-04&attempt=2");
  });

  it("rejects other sites and tricks", () => {
    for (const bad of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "\\\\evil.example",
      "/%0d%0aSet-Cookie:x",
      "/\tevil",
      "javascript:alert(1)",
      "pyq/1",
      "",
      "/login",
      "/login?next=/x",
      "/" + "a".repeat(600),
      undefined,
      ["/pyq"],
    ]) {
      const r = safeNextPath(bad);
      // Percent-encoded text stays encoded inside the path, which is harmless; everything else must be refused.
      if (bad === "/%0d%0aSet-Cookie:x") expect(r).toBe("/%0d%0aSet-Cookie:x");
      else expect(r, String(bad)).toBeNull();
    }
  });

  it("builds login links with an encoded return path", () => {
    expect(loginHref("/pyq/5")).toBe("/login?next=%2Fpyq%2F5");
    expect(loginHref("//evil.example")).toBe("/login");
  });
});

describe("cross-site request check", () => {
  const req = (headers: Record<string, string>) => new Request("http://app.test/api/pyq/1/start", { method: "POST", headers });
  it("allows same-origin and header-less requests, refuses other origins", () => {
    expect(isSameOrigin(req({ host: "app.test", origin: "http://app.test" }))).toBe(true);
    expect(isSameOrigin(req({ host: "app.test" }))).toBe(true);
    expect(isSameOrigin(req({ host: "app.test", origin: "https://evil.example" }))).toBe(false);
    expect(isSameOrigin(req({ host: "app.test", origin: "null" }))).toBe(false);
    expect(isSameOrigin(req({ host: "internal:3000", "x-forwarded-host": "app.test", origin: "https://app.test" }))).toBe(true);
  });
});

describe("rate limit", () => {
  it("allows up to the limit per window, then resets", () => {
    const key = `test-${Math.random()}`;
    for (let i = 0; i < 3; i++) expect(rateLimit(key, 3, 1000, 0)).toBe(true);
    expect(rateLimit(key, 3, 1000, 10)).toBe(false);
    expect(rateLimit(key, 3, 1000, 1000)).toBe(true);
  });
});

describe("guest preview track", () => {
  it("keeps only the free set, never unlocks the next one and drops history", async () => {
    const set = (await getPyqSet(FREE_PREVIEW.pyq))!;
    const total = guestTotal("pyq");
    const track = clean("pyq", undefined);
    expect(isUnlocked(track, FREE_PREVIEW.pyq, total)).toBe(true);
    expect(isUnlocked(track, FREE_PREVIEW.pyq + 1, total)).toBe(false);

    const now = Date.now();
    startPractice(track, set, now, total);
    const answers: Record<string, OptionKey[]> = Object.fromEntries(set.questions.map((q) => [q.id, q.correct]));
    const out = submitPractice(track, set, answers, now + 60_000, total);
    expect(out.score).toBe(set.questions.length);
    expect(out.nextUnlocked).toBeNull();

    // The report works on a guest track and offers no "Next set".
    const report = buildSetReport(set, track, await getAllPyqSets(), total);
    expect(report.hasNextSet).toBe(false);
    expect(report.nextUnlocked).toBe(false);

    // What gets saved to the cookie: the free set only, no history, still capped.
    const tampered = { ...track, unlockedUpTo: 99, sets: { ...track.sets, 2: track.sets[FREE_PREVIEW.pyq] } };
    const saved = clean("pyq", tampered);
    expect(Object.keys(saved.sets)).toEqual([String(FREE_PREVIEW.pyq)]);
    expect(saved.unlockedUpTo).toBe(FREE_PREVIEW.pyq);
    expect(saved.history).toEqual([]);

    applyReset(saved, FREE_PREVIEW.pyq, total);
    expect(saved.sets[FREE_PREVIEW.pyq]).toBeUndefined();
  });

  it("guests cannot start any set but the free one", async () => {
    const other = (await getGkSet(FREE_PREVIEW.gk + 1))!;
    expect(() => startPractice(clean("gk", undefined), other, Date.now(), guestTotal("gk"))).toThrow(/locked/);
  });

  it("a full guest attempt fits in one cookie", async () => {
    const set = (await getPyqSet(FREE_PREVIEW.pyq))!;
    const track = clean("pyq", undefined);
    startPractice(track, set, Date.now(), guestTotal("pyq"));
    track.sets[set.setId].answers = Object.fromEntries(set.questions.map((q) => [q.id, q.correct]));
    track.sets[set.setId].marked = set.questions.map((q) => q.id);
    // iron-session output is roughly 4/3 of the JSON plus ~100 bytes; browsers allow about 4096 per cookie.
    expect(JSON.stringify({ kind: "preview", track }).length * 1.4 + 150).toBeLessThan(4096);
  });
});
