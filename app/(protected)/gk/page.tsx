import type { Metadata } from "next";
import { currentUser } from "@/lib/session";
import { getProgress } from "@/lib/store";
import { getAllGkSets, gkSetCount, gkTrack } from "@/lib/gk";
import { buildSetList } from "@/lib/report";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { SetCard } from "@/components/set-card";
import { PRACTICE_DURATION_SECONDS } from "@/lib/types";
import { readGuestTrack } from "@/lib/preview";
import { FREE_PREVIEW } from "@/lib/access-rules";
import { GuestBanner } from "@/components/guest-banner";

export const metadata: Metadata = { title: "GK/GS Sets" };

export default async function GkPage() {
  // Guests can browse every set; only the free preview set can be started (its attempt lives in a cookie).
  const user = await currentUser();
  const [sets, total] = await Promise.all([getAllGkSets(), gkSetCount()]);
  const track = user ? gkTrack(await getProgress(user.id)) : await readGuestTrack("gk");
  const list = buildSetList(track, sets, total);
  const free = FREE_PREVIEW.gk;
  const done = list.filter((s) => s.status === "completed").length;
  const unlocked = list.filter((s) => s.unlocked).length;

  return (
    <>
      <PageHeader eyebrow="BPSC TRE 4.0 General Studies" title="GK/GS Sets">
        {user && (
          <>
            <Badge variant="success" className="px-3 py-1 text-sm">{done} completed</Badge>
            <Badge className="px-3 py-1 text-sm">{unlocked} unlocked</Badge>
          </>
        )}
      </PageHeader>
      <p className="-mt-3 mb-6 max-w-2xl text-sm text-muted-foreground sm:-mt-5">
        BPSC TRE के असली प्रश्नपत्रों के पैटर्न पर सामान्य अध्ययन (हिंदी): 25 प्रश्न प्रति सेट, {PRACTICE_DURATION_SECONDS / 60} मिनट। हर सेट में
        सामान्य विज्ञान 6, समसामयिकी एवं सामान्य जागरूकता 7, भूगोल एवं पर्यावरण 6 और आधुनिक भारत का इतिहास 6 प्रश्न हैं; बिहार के प्रश्न इन्हीं
        में शामिल हैं। गणित नहीं है। समसामयिकी दिसंबर 2026 तक की है। सही +1, गलत -1/3, अनुत्तरित 0। सेट जमा करने पर अगला सेट खुलता है।
      </p>
      {!user && <GuestBanner variant="browse" next="/gk" freeSet={{ label: `GK/GS Set ${free}`, href: `/gk/${free}` }} />}
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">No GK/GS sets are available yet.</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((s) => (
            <SetCard key={s.setId} s={s} pageBase="/gk" apiBase="/api/gk" guest={!user} free={s.setId === free} />
          ))}
        </div>
      )}
    </>
  );
}
