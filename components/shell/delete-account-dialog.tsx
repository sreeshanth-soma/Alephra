"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { signOutAndForget } from "@/lib/sign-out";

type Counts = {
  reports: number;
  prescriptions: number;
  medicines: number;
  reminders: number;
  appointments: number;
  vitals: number;
  results: number;
  shareLinks: number;
};

const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** What the account holds, as lines for the dialog. Empty kinds are left out. */
function lines(c: Counts): string[] {
  return [
    c.reports && `${n(c.reports, "report", "reports")} and the original files`,
    c.prescriptions && n(c.prescriptions, "prescription", "prescriptions"),
    c.medicines && n(c.medicines, "medicine you added", "medicines you added"),
    c.results && n(c.results, "result you entered", "results you entered"),
    c.vitals && n(c.vitals, "vitals entry", "vitals entries"),
    c.reminders && n(c.reminders, "reminder", "reminders"),
    c.appointments && n(c.appointments, "appointment", "appointments"),
    c.shareLinks &&
      `${n(c.shareLinks, "share link", "share links")}, which ${c.shareLinks === 1 ? "stops" : "stop"} working at once`,
  ].filter((l): l is string => Boolean(l));
}

/** Confirm, then delete everything in the account, clear this browser's copies and sign out. */
export function DeleteAccountDialog({
  open,
  onOpenChange,
  email,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  email: string;
}) {
  const [counts, setCounts] = useState<Counts | null>(null);
  const [countError, setCountError] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setTyped("");
    setError("");
    setCountError(false);
    let live = true;
    fetch("/api/account", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((c: Counts) => live && setCounts(c))
      .catch(() => live && setCountError(true));
    return () => {
      live = false;
    };
  }, [open]);

  async function remove() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: "delete" }),
      });
      if (!res.ok) throw new Error();
      // Reminders and appointments saved only in this browser belong to the account too.
      for (const key of ["alephra.reminders", "alephra.appointments"]) {
        try {
          localStorage.removeItem(key);
        } catch {}
      }
      await signOutAndForget();
    } catch {
      setError("Couldn't delete your account. Nothing was removed. Please try again.");
      setBusy(false);
    }
  }

  const held = counts ? lines(counts) : [];
  const ready = typed.trim().toLowerCase() === "delete";

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete your account and all your data?</DialogTitle>
          <DialogDescription>
            This permanently removes everything Alephra holds for {email}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-sm text-muted-foreground">
          {!counts && !countError && <p role="status">Counting what&apos;s in your account</p>}
          {countError && <p>Couldn&apos;t count what&apos;s in your account. Deleting still removes all of it.</p>}
          {counts && held.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-foreground">
              {held.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          )}
          {counts && held.length === 0 && <p>Your account has no saved reports or entries yet.</p>}
          <p>
            Your Ask conversation in this browser is cleared too, and you&apos;re signed out. Signing in again starts a new,
            empty account. This can&apos;t be undone.
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="confirm-delete" className="text-sm font-medium">
            Type <span className="font-semibold">delete</span> to confirm
          </label>
          <Input
            id="confirm-delete"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            disabled={busy}
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-out-text">
            {error}
          </p>
        )}

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={busy}>
              Cancel
            </Button>
          </DialogClose>
          <Button type="button" variant="destructive" onClick={remove} disabled={!ready || busy}>
            {busy ? "Deleting" : "Delete my account"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
