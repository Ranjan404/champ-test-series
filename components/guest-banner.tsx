import Link from "next/link";
import { LogIn, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { loginHref } from "@/lib/access-rules";

/**
 * Shown to logged-out visitors. "browse": on a set list (what they can do as a guest);
 * "result": after the free preview test (the score is not saved to any account).
 */
export function GuestBanner({ variant, next, freeSet }: { variant: "browse" | "result"; next?: string; freeSet?: { label: string; href: string } }) {
  return (
    <div className="mb-6 flex flex-col gap-3 rounded-lg border border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <Sparkles className="mt-0.5 size-5 shrink-0 text-primary" />
        {variant === "browse" ? (
          <p className="text-sm">
            <span className="font-semibold">You&apos;re browsing as a guest.</span>{" "}
            {freeSet ? (
              <>
                <Link href={freeSet.href} className="font-semibold text-primary underline-offset-2 hover:underline">
                  {freeSet.label}
                </Link>{" "}
                is a free preview you can take right now. Log in to start any other set and save your progress.
              </>
            ) : (
              <>Log in to start a test and save your progress.</>
            )}
          </p>
        ) : (
          <p className="text-sm">
            <span className="font-semibold">This was a free preview.</span> Your score is kept only in this browser for a short time and is not saved
            to an account. Log in to save your scores, track your progress and unlock every set.
          </p>
        )}
      </div>
      <Button asChild className="shrink-0">
        <Link href={next ? loginHref(next) : "/login"}>
          <LogIn /> Log in
        </Link>
      </Button>
    </div>
  );
}
