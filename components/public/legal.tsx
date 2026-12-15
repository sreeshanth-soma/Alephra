import { cn } from "@/lib/utils";
import { publicColumn } from "./column";

/** Privacy and terms: one readable column, serif headings, plain lists. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <article className={cn(publicColumn, "pb-20 pt-10 sm:pt-14")}>
      <div className="max-w-[68ch]">
        <h1 className="font-serif text-[36px] font-normal leading-[1.1] tracking-[-0.015em] sm:text-[44px]">{title}</h1>
        <p className="mt-3 text-sm text-muted-foreground">Last updated {updated}</p>
        <div className="mt-8 text-[15.5px] leading-[1.7] [&_a:hover]:underline [&_a]:rounded [&_a]:font-medium [&_a]:text-primary [&_h3]:mt-6 [&_h3]:text-[15px] [&_h3]:font-semibold [&_li]:mt-1.5 [&_li]:pl-1 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
          {children}
        </div>
      </div>
    </article>
  );
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10 border-t border-border pt-7">
      <h2 className="font-serif text-[24px] font-normal leading-tight tracking-[-0.01em]">{title}</h2>
      {children}
    </section>
  );
}

/** A passage the reader must not miss, such as the medical disclaimer. */
export function LegalNote({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-4 rounded-md border border-line-strong bg-card px-4 py-3.5 sm:px-5">
      <p className="!mt-0 font-semibold">{title}</p>
      {children}
    </div>
  );
}
