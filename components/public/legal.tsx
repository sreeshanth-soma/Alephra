import { cn } from "@/lib/utils";
import { publicColumn } from "./column";

const prose =
  "max-w-[70ch] text-[15.5px] leading-[1.65] [&>*:first-child]:mt-0 [&_a:hover]:decoration-current [&_a]:rounded [&_a]:underline [&_a]:decoration-line-strong [&_a]:underline-offset-[3px] [&_h3]:mt-6 [&_h3]:font-medium [&_li]:mt-1.5 [&_li]:pl-1 [&_p]:mt-3 [&_strong]:font-medium [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:text-muted-foreground [&_ul_strong]:text-foreground";

/** Privacy and terms: each section's heading on the left, its text beside it; one column on phones. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <article className={cn(publicColumn, "pb-14 pt-6 sm:pt-10")}>
      <h1 className="text-[34px] font-normal leading-[1.04] tracking-[-0.045em] sm:text-[44px] lg:text-[54px] lg:leading-[1.02]">{title}</h1>
      <p className="mt-3 text-[15px] text-faint">Last updated {updated}</p>
      <div className="mt-8 sm:mt-10">{children}</div>
    </article>
  );
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4 border-t border-border py-8 sm:py-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-10">
      <h2 className="max-w-[18ch] text-[22px] font-normal leading-tight tracking-[-0.025em] sm:text-[26px]">{title}</h2>
      <div className={prose}>{children}</div>
    </section>
  );
}

/** A passage the reader must not miss, such as the medical disclaimer. `lead` is the one at the top of the page, in the sections' two columns. */
export function LegalNote({ title, lead = false, children }: { title: string; lead?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("tile px-5 py-5 sm:px-8 sm:py-7", lead ? "mb-8 grid gap-2 sm:mb-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-10" : "mb-6")}>
      <p className={cn("!mt-0 text-lg tracking-[-0.02em]", lead && "sm:text-[21px] sm:leading-tight")}>{title}</p>
      <div className={cn("max-w-[70ch] text-[15.5px] leading-[1.6]", lead ? "[&_p]:mt-0" : "text-muted-foreground [&_p]:!mt-2")}>{children}</div>
    </div>
  );
}
