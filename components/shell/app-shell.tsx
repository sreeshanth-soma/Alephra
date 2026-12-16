"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { AccountMenu } from "./account-menu";
import { NAV, currentItem } from "./nav";

const Wordmark = ({ className }: { className?: string }) => (
  <Link
    href="/dashboard"
    className={cn("inline-flex min-h-11 items-center font-serif text-[25px] font-medium leading-none tracking-[-0.015em] text-foreground", className)}
  >
    Alephra
  </Link>
);

/** Signed-in layout: a sidebar from the lg breakpoint, a top bar and bottom tabs below it. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const current = currentItem(pathname);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[224px_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:shadow"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-screen flex-col border-r px-3 pb-3.5 pt-[22px] lg:flex">
        <Wordmark className="px-2.5 pb-[22px]" />
        <nav aria-label="Main" className="flex flex-col gap-0.5">
          {NAV.map((item) => {
            const active = item === current;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-[11px] rounded-[7px] px-2.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active && "bg-accent text-foreground",
                )}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.6} aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto">
          <AccountMenu />
        </div>
      </aside>

      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b bg-background px-4 lg:hidden">
        <Wordmark className="text-[23px]" />
        <AccountMenu compact />
      </header>

      <main id="main" className="min-w-0 pb-24 lg:pb-0">
        {children}
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 grid border-t bg-background px-1 pb-[max(env(safe-area-inset-bottom),12px)] pt-1.5 lg:hidden"
        style={{ gridTemplateColumns: `repeat(${NAV.filter((i) => i.phone).length}, minmax(0, 1fr))` }}
      >
        {NAV.filter((i) => i.phone).map((item) => {
          const active = item === current;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-[46px] flex-col items-center justify-center gap-[3px] rounded-lg text-[11px] font-medium text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active && "text-foreground",
              )}
            >
              <Icon className={cn("h-5 w-5", active && "text-primary")} strokeWidth={active ? 2 : 1.6} aria-hidden />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
