"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { publicColumn } from "./column";

const navLink =
  "rounded text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Signed-in visitors get a way back into the app instead of "Sign in". */
export const useSignedIn = () => useSession().status === "authenticated";

function PublicHeader({ minimal }: { minimal: boolean }) {
  const signedIn = useSignedIn();
  return (
    <header className="border-b border-border">
      <div className={cn(publicColumn, "flex h-16 items-center justify-between gap-6 sm:h-[72px]")}>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded font-serif text-[25px] font-medium leading-none tracking-[-0.015em] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Alephra
        </Link>
        {!minimal && (
          <nav aria-label="Site" className="flex items-center gap-6">
            <Link href="/#how" className={cn(navLink, "max-sm:hidden")}>
              How it works
            </Link>
            <Link href="/privacy" className={cn(navLink, "max-sm:hidden")}>
              Privacy
            </Link>
            <Button asChild variant="outline">
              {signedIn ? <Link href="/dashboard">Open Alephra</Link> : <Link href="/signin">Sign in</Link>}
            </Button>
          </nav>
        )}
      </div>
    </header>
  );
}

function PublicFooter() {
  return (
    <footer className="border-t border-border">
      <div
        className={cn(
          publicColumn,
          "flex flex-col gap-3 py-7 text-[13px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between",
        )}
      >
        <p>Alephra is not medical advice. In an emergency, call 112.</p>
        <nav aria-label="Legal" className="flex gap-5">
          <Link href="/privacy" className={cn(navLink, "inline-flex min-h-11 items-center text-[13px] sm:min-h-0")}>
            Privacy
          </Link>
          <Link href="/terms" className={cn(navLink, "inline-flex min-h-11 items-center text-[13px] sm:min-h-0")}>
            Terms
          </Link>
        </nav>
      </div>
    </footer>
  );
}

/** Landing, sign-in, legal and shared pages. Sign-in and shared reports keep the header to the wordmark. */
export function PublicFrame({ pathname, children }: { pathname: string; children: React.ReactNode }) {
  const minimal = pathname === "/signin" || pathname.startsWith("/shared/");
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader minimal={minimal} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
