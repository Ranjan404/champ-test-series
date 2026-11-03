import type { Metadata } from "next";
import { DailyTest } from "@/components/daily-test";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Daily Test" };

export default async function DailyTestPage() {
  await requireUser("/daily/test");
  return <DailyTest />;
}
