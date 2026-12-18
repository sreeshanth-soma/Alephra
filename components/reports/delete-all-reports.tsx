"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { prescriptionStorage } from "@/lib/prescription-storage";
import { Button } from "@/components/ui/button";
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

/** Delete every report and stop every share link. Values the user entered, vitals and the care plan are kept. */
export function DeleteAllReports({ ids }: { ids: string[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const [error, setError] = useState("");

  async function removeAll() {
    setBusy(true);
    setError("");
    try {
      // Links first: each keeps its own copy of a report.
      const res = await fetch("/api/share-links", { cache: "no-store" });
      if (!res.ok) throw new Error("Couldn't load your share links, so nothing was deleted.");
      for (const link of ((await res.json()).shareLinks ?? []) as { shareId: string }[]) {
        const r = await fetch(`/api/share-links?shareId=${encodeURIComponent(link.shareId)}`, { method: "DELETE" });
        if (!r.ok) throw new Error("Couldn't stop your share links, so no report was deleted.");
      }
      for (const [i, id] of ids.entries()) {
        const r = await fetch(`/api/reports?id=${encodeURIComponent(id)}`, { method: "DELETE" });
        if (!r.ok) throw new Error(`Deleted ${i} of ${ids.length} reports, then one failed. Please try again.`);
        await prescriptionStorage.forgetReport(id);
        setDone(i + 1);
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't delete your reports.");
      setBusy(false);
      router.refresh();
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex min-h-11 items-center rounded-full px-1 text-[13.5px] text-faint hover:text-out-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Delete all reports
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete all {ids.length} reports?</DialogTitle>
          <DialogDescription>
            This removes every report and its results from your account, and any links you shared stop working. Values
            you entered, vitals, reminders and your care plan are kept. This can&apos;t be undone.
          </DialogDescription>
        </DialogHeader>
        {busy && !error && (
          <p role="status" className="text-sm text-muted-foreground">
            Deleted {done} of {ids.length}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-flag">
            {error}
          </p>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={busy}>
              Cancel
            </Button>
          </DialogClose>
          <Button type="button" variant="destructive" onClick={removeAll} disabled={busy}>
            {busy ? "Deleting" : `Delete ${ids.length} reports`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
