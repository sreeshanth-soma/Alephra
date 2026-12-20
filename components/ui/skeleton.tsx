// Grey placeholders in the shape of a page, shown the moment a page is opened and replaced when its data arrives.
// Each route's loading.tsx builds its page from these, so the layout doesn't jump when the real page comes in.
import { cn } from "@/lib/utils";
import { Page } from "./page-header";

/** One grey bar or block. */
export function Bone({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-full bg-surface-2 motion-reduce:animate-none", className)} />;
}

/** A page being loaded: announced once to screen readers, then its placeholders. */
export function Loading({ what, className, children }: { what: string; className?: string; children: React.ReactNode }) {
  return (
    <Page className={className}>
      <div role="status" aria-live="polite">
        <span className="sr-only">Opening {what}</span>
        <div aria-hidden>{children}</div>
      </div>
    </Page>
  );
}

/** The page title, sized like PageHeader's, with an optional back link and second line. */
export function HeaderBone({ back = false, subtitle = false }: { back?: boolean; subtitle?: boolean }) {
  return (
    <div className="mb-6 sm:mb-8">
      {back && <Bone className="mb-5 h-4 w-20" />}
      <Bone className="h-[34px] w-56 sm:h-[44px] sm:w-72 lg:h-[54px] lg:w-96" />
      {subtitle && <Bone className="mt-2 h-[34px] w-40 opacity-60 sm:h-[44px] sm:w-56 lg:h-[54px]" />}
    </div>
  );
}

/** A tile with a heading and rows, like a list of results or reports. */
export function TileBone({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("tile px-5 pb-3 pt-5 sm:px-[26px] sm:pt-6", className)}>
      <Bone className="h-4 w-40" />
      <div className="mt-3">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 border-t border-border py-4 first:border-t-0">
            <Bone className={cn("h-4", ["w-44", "w-36", "w-52", "w-32"][i % 4])} />
            <Bone className="h-4 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}
