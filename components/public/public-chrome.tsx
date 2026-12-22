"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { publicColumn } from "./column";

const quietLink =
  "inline-flex min-h-11 items-center rounded-full hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Signed-in visitors get a way back into the app instead of "Sign in". */
export const useSignedIn = () => useSession().status === "authenticated";

function PublicHeader({ minimal }: { minimal: boolean }) {
  const signedIn = useSignedIn();
  return (
    <header className={cn(publicColumn, "flex items-center justify-between gap-6 py-3 lg:h-[var(--bar)] lg:py-0")}>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center rounded-md text-[21px] font-semibold tracking-[-0.035em] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Alephra
      </Link>
      {!minimal && (
        <nav aria-label="Site" className="flex items-center gap-7 text-sm text-muted-foreground print:hidden">
          <Link href="/#how" className={cn(quietLink, "max-sm:hidden")}>
            How it works
          </Link>
          <Link href="/privacy" className={cn(quietLink, "max-sm:hidden")}>
            Privacy
          </Link>
          <Button asChild variant="outline">
            {signedIn ? <Link href="/dashboard">Open Alephra</Link> : <Link href="/signin">Sign in</Link>}
          </Button>
        </nav>
      )}
    </header>
  );
}

function PublicFooter() {
  return (
    <footer
      className={cn(
        publicColumn,
        "flex flex-col gap-1 pb-9 text-[13px] text-faint sm:flex-row sm:items-center sm:justify-between",
      )}
    >
      <p>Not medical advice. In an emergency, call 112.</p>
      <nav aria-label="Legal" className="flex gap-6 print:hidden">
        <Link href="/privacy" className={quietLink}>
          Privacy
        </Link>
        <Link href="/terms" className={quietLink}>
          Terms
        </Link>
      </nav>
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
