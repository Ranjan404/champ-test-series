import { currentUser } from "@/lib/session";
import { Navbar } from "@/components/navbar";

export const dynamic = "force-dynamic";

// Not every page in this group needs a login any more: the set lists and the free preview sets are open to guests
// (see lib/access-rules.ts). Each page checks access itself with requireUser() or setAccess().
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar username={user?.username ?? null} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-8">{children}</main>
    </div>
  );
}
