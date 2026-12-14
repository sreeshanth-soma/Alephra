"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Share } from "lucide-react";
import { prescriptionStorage } from "@/lib/prescription-storage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type ShareLink = { shareId: string; url: string; expiresAt: string; viewCount: number; maxViews: number | null; hasPassword: boolean };

const EXPIRY = [
  { hours: 24, label: "1 day" },
  { hours: 24 * 7, label: "7 days" },
  { hours: 24 * 30, label: "30 days" },
];

const whenExpires = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Links to this report, newest first; the share API caches its list, so always ask the server. */
async function fetchLinks(reportId: string): Promise<ShareLink[]> {
  const res = await fetch(`/api/share-links?reportId=${encodeURIComponent(reportId)}`, { cache: "no-store" });
  if (!res.ok) throw new Error("Couldn't load your share links.");
  const data = await res.json();
  return (data.shareLinks as ShareLink[]).filter((l) => new Date(l.expiresAt) > new Date());
}

/** Share: create a read-only link that expires, optionally with a password, and revoke links. */
export function ShareReport({ report }: { report: { id: string; fileName: string; uploadDate: string; summary: string; shareText: string } }) {
  const [open, setOpen] = useState(false);
  const [links, setLinks] = useState<ShareLink[] | null>(null);
  const [hours, setHours] = useState(24);
  const [password, setPassword] = useState("");
  const [maxViews, setMaxViews] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    fetchLinks(report.id).then(setLinks, (e) => setError(e.message));
  }, [open, report.id]);

  async function create() {
    setBusy(true);
    setError("");
    try {
      const views = Number.parseInt(maxViews, 10);
      const res = await fetch("/api/share-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportId: report.id,
          fileName: report.fileName,
          reportData: report.shareText,
          summary: report.summary,
          uploadedAt: report.uploadDate,
          expiryHours: hours,
          maxViews: views > 0 ? views : undefined,
          password: password.trim() || undefined,
        }),
      });
      if (!res.ok) throw new Error("Couldn't create the link. Please try again.");
      setPassword("");
      setMaxViews("");
      setLinks(await fetchLinks(report.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't create the link.");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(shareId: string) {
    setError("");
    const res = await fetch(`/api/share-links?shareId=${encodeURIComponent(shareId)}`, { method: "DELETE" });
    if (!res.ok) return setError("Couldn't stop that link. Please try again.");
    setLinks((prev) => prev?.filter((l) => l.shareId !== shareId) ?? null);
  }

  async function copy(link: ShareLink) {
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(link.shareId);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      setError("Couldn't copy. Select the link and copy it instead.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <Share className="h-4 w-4" aria-hidden />
          Share
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Share this report</DialogTitle>
          <DialogDescription>
            Anyone with the link can read the report&apos;s summary and text until it expires. They can&apos;t see your other
            reports.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Link stops working after</legend>
            <div className="flex gap-2">
              {EXPIRY.map((e) => (
                <Button
                  key={e.hours}
                  type="button"
                  size="sm"
                  variant={hours === e.hours ? "default" : "outline"}
                  aria-pressed={hours === e.hours}
                  onClick={() => setHours(e.hours)}
                >
                  {e.label}
                </Button>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium">Password (optional)</span>
              <Input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium">Most views (optional)</span>
              <Input inputMode="numeric" pattern="[0-9]*" value={maxViews} onChange={(e) => setMaxViews(e.target.value.replace(/\D/g, ""))} />
            </label>
          </div>
          <Button type="button" onClick={create} disabled={busy} className="w-full">
            {busy ? "Creating link" : "Create link"}
          </Button>
        </div>

        {error && (
          <p role="alert" className="text-sm text-flag">
            {error}
          </p>
        )}

        {links && links.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-medium">Active links</h3>
            <ul className="divide-y divide-border border-y border-border">
              {links.map((l) => (
                <li key={l.shareId} className="py-3">
                  <div className="flex items-center gap-2">
                    <Input readOnly value={l.url} aria-label="Share link" className="h-9 font-normal sm:h-9" onFocus={(e) => e.target.select()} />
                    <Button type="button" variant="outline" size="sm" onClick={() => copy(l)} aria-label="Copy link">
                      {copied === l.shareId ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
                    </Button>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-3 text-[13px] text-muted-foreground">
                    <span>
                      Until {whenExpires(l.expiresAt)}, {l.maxViews ? `${l.viewCount} of ${l.maxViews} views` : `${l.viewCount} views`}
                      {l.hasPassword ? ", password" : ""}
                    </span>
                    <button type="button" onClick={() => revoke(l.shareId)} className="rounded font-medium text-flag hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      Stop sharing
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Delete the report and stop its share links (the API keeps a copy of the report in each link). */
export function DeleteReport({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setBusy(true);
    setError("");
    try {
      for (const link of await fetchLinks(id).catch(() => [] as ShareLink[])) {
        const res = await fetch(`/api/share-links?shareId=${encodeURIComponent(link.shareId)}`, { method: "DELETE" });
        if (!res.ok) throw new Error("Couldn't stop this report's share links, so it wasn't deleted.");
      }
      const res = await fetch(`/api/reports?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Couldn't delete the report. Please try again.");
      // Chat keeps its own copy of the report list in this browser.
      await prescriptionStorage.forgetReport(id);
      router.replace("/reports");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't delete the report.");
      setBusy(false);
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className="rounded font-medium text-flag hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Delete report
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this report?</DialogTitle>
          <DialogDescription>
            This removes &ldquo;{title}&rdquo; and its results from your account, and any links you shared to it stop
            working. This can&apos;t be undone.
          </DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-sm text-flag">
            {error}
          </p>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <Button type="button" variant="destructive" onClick={remove} disabled={busy}>
            {busy ? "Deleting" : "Delete report"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The report as read, as a JSON file. */
export function DownloadJson({ fileName, data }: { fileName: string; data: unknown }) {
  function download() {
    const blob = new Blob([JSON.stringify({ ...(data as object), exportedAt: new Date().toISOString() }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName.replace(/\.[^.]+$/, "")}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
  return (
    <button type="button" onClick={download} className="rounded font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      Download as JSON
    </button>
  );
}
