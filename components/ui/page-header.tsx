import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/** The content column of an app page, centred under the top bar. */
export function Page({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-[1280px] px-4 pb-10 pt-3 sm:px-8 lg:px-10 lg:pt-6", className)}>{children}</div>;
}

/**
 * The page title, large and light, with an optional second line in grey at the same size ("Reports / 40 from 7
 * labs"), a smaller line under both, and the page's actions on the right (below on phones).
 */
export function PageHeader({
  title,
  subtitle,
  description,
  actions,
  back,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <>
      {back && (
        <Link
          href={back.href}
          className="-ml-1 mb-3 inline-flex min-h-11 items-center gap-1 rounded-full pr-2 text-sm text-faint hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
          {back.label}
        </Link>
      )}
      <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <h1 className="text-[34px] font-normal leading-[1.04] tracking-[-0.045em] sm:text-[44px] lg:text-[54px] lg:leading-[1.02]">
            {title}
            {subtitle && <span className="block text-dim">{subtitle}</span>}
          </h1>
          {description && <p className="mt-3 max-w-[640px] text-[15px] text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-none gap-2.5 [&>*]:flex-1 sm:[&>*]:flex-none">{actions}</div>}
      </div>
    </>
  );
}
