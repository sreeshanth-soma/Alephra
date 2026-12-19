"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { WorkingLink } from "@/lib/reports/records";
import { formatDate, plural } from "@/lib/reports/format";
import { Button } from "@/components/ui/button";
import { LocalTime } from "@/components/ui/local-time";
import { cn } from "@/lib/utils";

export type SharedLink = WorkingLink & { title: string; reportExists: boolean };

const STOPS: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" };

function views(l: SharedLink) {
  const seen = l.views === 0 ? "Not opened yet" : `Opened ${plural(l.views, "time")}`;
  return l.maxViews ? `${seen}, stops after ${plural(l.maxViews, "view")}` : seen;
}

function StopLink({ shareId, title }: { shareId: string; title: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <span className="inline-flex flex-col items-end">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy}
        aria-label={`Stop the link to ${title}`}
        onClick={async () => {
          setBusy(true);
          setError("");
          const res = await fetch(`/api/share-links?shareId=${encodeURIComponent(shareId)}`, { method: "DELETE" }).catch(() => null);
          if (res?.ok) router.refresh();
          else {
            setError("Couldn't stop it. Try again.");
            setBusy(false);
          }
        }}
      >
        {busy ? "Stopping" : "Stop"}
      </Button>
      {error && (
        <span role="alert" className="mt-1 text-[13px] text-out-text">
          {error}
        </span>
      )}
    </span>
  );
}

/** Every share link that still opens, in one place, with Stop. */
export function SharedLinks({ links }: { links: SharedLink[] }) {
  return (
    <section aria-labelledby="shared-links" className="tile mt-3 px-5 pb-3 pt-5 sm:mt-5 sm:px-[26px] sm:pt-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="shared-links" className="text-xl tracking-[-0.025em]">
          Shared links
        </h2>
        <span className="text-[13.5px] text-faint">{plural(links.length, "working link")}</span>
      </div>
      <p className="mt-0.5 text-[14px] text-faint">Anyone with a link can open what it shows until it stops. Deleting a report also stops its share links.</p>
      <ul className="mt-2">
        {links.map((l, i) => (
          <li
            key={l.shareId}
            className={cn("grid gap-x-4 gap-y-2 py-[13px] sm:grid-cols-[1fr_190px_170px_auto] sm:items-center", i > 0 && "border-t border-border")}
          >
            <div className="min-w-0">
              {l.reportExists ? (
                <Link href={`/reports/${l.reportId}`} className="font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {l.title}
                </Link>
              ) : (
                <span className="font-medium">{l.title}</span>
              )}
              <p className="text-[13px] text-faint">
                Made {formatDate(l.made)}
                {l.hasPassword ? ", with a password" : ""}
              </p>
            </div>
            <div className="max-sm:flex max-sm:gap-1.5 max-sm:text-[13.5px]">
              <p className="text-[12.5px] text-faint max-sm:text-[13.5px]">Stops</p>
              <LocalTime iso={l.stops} options={STOPS} className="tabular-nums" />
            </div>
            <div className="max-sm:text-[13.5px]">
              <p className="text-[12.5px] text-faint max-sm:hidden">Views</p>
              <p className="max-sm:text-faint">{views(l)}</p>
            </div>
            <div className="max-sm:-mt-1">
              <StopLink shareId={l.shareId} title={l.title} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
