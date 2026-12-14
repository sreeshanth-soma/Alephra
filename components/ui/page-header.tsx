import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/** The content column of an app page, left-aligned beside the sidebar. */
export function Page({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("max-w-[1080px] px-4 pb-16 pt-5 sm:px-8 sm:pt-8 lg:px-11 lg:pt-9", className)}>{children}</div>;
}

/** Page title in the serif, an optional line under it, and the page's actions on the right (below on phones). */
export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <>
      {back && (
        <Link
          href={back.href}
          className="-ml-1 mb-3 inline-flex items-center gap-1 rounded-md text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
          {back.label}
        </Link>
      )}
      <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between sm:gap-5">
        <div className="min-w-0">
          <h1 className="font-serif text-[28px] font-normal leading-[1.12] tracking-[-0.015em] sm:text-4xl">{title}</h1>
          {description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-none gap-2.5 [&>*]:flex-1 sm:[&>*]:flex-none">{actions}</div>}
      </div>
    </>
  );
}
