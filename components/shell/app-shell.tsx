"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AccountMenu } from "./account-menu";
import { NAV, PHONE_TABS, currentItem } from "./nav";

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const Wordmark = () => (
  <Link
    href="/dashboard"
    className={cn("inline-flex min-h-11 items-center justify-self-start rounded-md text-[21px] font-semibold tracking-[-0.035em] text-foreground", focusRing)}
  >
    Alephra
  </Link>
);

/**
 * Signed-in layout: a top bar with the menu from the lg breakpoint, staying in view while the page scrolls; below lg,
 * a top bar that scrolls away and a glass tab bar fixed at the bottom.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const current = currentItem(pathname);
  // Once the page has scrolled, a hairline separates the bar from what passes under it.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-full focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:shadow-float"
      >
        Skip to content
      </a>

      <div
        className={cn(
          "lg:sticky lg:top-0 lg:z-30 lg:bg-[hsl(var(--background)/0.8)] lg:backdrop-blur-xl lg:backdrop-saturate-150 lg:transition-shadow",
          scrolled && "lg:shadow-[inset_0_-1px_0_var(--line)]",
        )}
      >
        <header className="mx-auto flex max-w-[1280px] items-center justify-between px-5 py-3 sm:px-8 lg:grid lg:h-[var(--bar)] lg:grid-cols-[1fr_auto_1fr] lg:px-10 lg:py-0">
          <Wordmark />
          <nav aria-label="Main" className="hidden gap-0.5 rounded-full bg-pill p-1 lg:flex">
            {NAV.map((item) => {
              const active = item === current;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-full px-[18px] py-2 text-sm text-pill-ink transition-colors hover:text-pill-on focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pill-on",
                    active && "bg-pill-on font-medium text-pill-on-ink hover:text-pill-on-ink",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center justify-end gap-2.5">
            <Button asChild variant="outline" className="hidden lg:inline-flex">
              <Link href="/reports/upload">
                <Plus className="h-4 w-4" aria-hidden />
                Upload a report
              </Link>
            </Button>
            <AccountMenu />
          </div>
        </header>
      </div>

      <main id="main" className="min-w-0">
        {children}
      </main>
      {/* Ask fills the window and says this under its own box. Hidden there with no padding: padding would make the
          page scroll past the window. */}
      <footer
        className={cn(
          "mx-auto max-w-[1280px] px-5 pb-[calc(120px+env(safe-area-inset-bottom))] text-[13px] text-faint sm:px-8 lg:px-10 lg:pb-9",
          pathname.startsWith("/ask") && "sr-only !p-0",
        )}
      >
        Not medical advice. In an emergency, call 112.
      </footer>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2.5 px-3.5 pb-[max(env(safe-area-inset-bottom),18px)] pt-3 lg:hidden"
      >
        <div className="glass grid h-16 flex-1 grid-cols-4 rounded-full px-1.5">
          {PHONE_TABS.map((item) => {
            const active = item === current;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "my-1.5 flex flex-col items-center justify-center gap-0.5 rounded-full text-[10.5px] text-faint",
                  focusRing,
                  active && "bg-foreground/[0.07] font-medium text-foreground",
                )}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 1.9 : 1.6} aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </div>
        <Link
          href="/reports/upload"
          aria-label="Upload a report"
          className={cn("glass grid h-16 w-16 flex-none place-items-center rounded-full text-foreground", focusRing)}
        >
          <Plus className="h-6 w-6" strokeWidth={1.6} aria-hidden />
        </Link>
      </nav>
    </div>
  );
}
