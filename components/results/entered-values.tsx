"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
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

const todayHere = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const optionalNumber = (v: FormDataEntryValue | null) => (v === null || String(v).trim() === "" ? undefined : Number(v));

/** Add a result the user has on paper or from a home device. Saved as their own entry, apart from reports. */
export function AddResult({ testNames, size, className }: { testNames: string[]; size?: "sm" | "default"; className?: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(form: FormData) {
    const name = String(form.get("name")).trim();
    const min = optionalNumber(form.get("min")), max = optionalNumber(form.get("max"));
    if (min !== undefined && max !== undefined && min > max) return setError("The lowest normal value is above the highest.");
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/labs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          value: form.get("value"),
          unit: String(form.get("unit")).trim(),
          date: form.get("date"),
          normalRange: { min, max },
          category: "Entered",
        }),
      });
      if (!res.ok) throw new Error();
      // A full load: the list beside the test changes too, and push followed by refresh cancels the push.
      window.location.assign(`/results/entered-${name.toLowerCase().replace(/[^a-z0-9]/g, "")}`);
    } catch {
      setError("Couldn't save this result. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => (setOpen(o), setError(""))}>
      <DialogTrigger asChild>
        <Button variant="outline" size={size} className={cn("gap-2", className)}>
          <Plus className="h-4 w-4" aria-hidden />
          Add a result
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a result</DialogTitle>
          <DialogDescription>For a value you have on paper or from a home device. It is listed under &ldquo;Entered by you&rdquo;, apart from your reports.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save(new FormData(e.currentTarget));
          }}
          className="grid gap-4"
        >
          <div className="grid gap-1.5">
            <Label htmlFor="ar-name">Test</Label>
            <Input id="ar-name" name="name" required maxLength={80} list="ar-names" placeholder="LDL cholesterol" autoComplete="off" />
            <datalist id="ar-names">
              {testNames.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="ar-value">Value</Label>
              <Input id="ar-value" name="value" type="number" step="any" required inputMode="decimal" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ar-unit">Unit</Label>
              <Input id="ar-unit" name="unit" required maxLength={30} placeholder="mg/dL" />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ar-date">Date</Label>
            <Input id="ar-date" name="date" type="date" required defaultValue={todayHere()} max={todayHere()} />
          </div>
          <fieldset className="grid gap-1.5">
            <legend className="mb-1.5 text-sm font-medium">Normal range, if printed</legend>
            <div className="grid grid-cols-2 gap-3">
              <Input name="min" type="number" step="any" inputMode="decimal" aria-label="Lowest normal value" placeholder="From" />
              <Input name="max" type="number" step="any" inputMode="decimal" aria-label="Highest normal value" placeholder="To" />
            </div>
          </fieldset>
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
            <Button type="submit" disabled={saving}>
              {saving ? "Saving" : "Save result"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Delete one value the user typed in. */
export function DeleteEntered({ id, description, isLast }: { id: string; description: string; isLast: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function remove() {
    setDeleting(true);
    setError("");
    try {
      const res = await fetch(`/api/labs?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      if (isLast) window.location.replace("/dashboard?show=you");
      else router.refresh();
    } catch {
      setError("Couldn't delete it. Try again.");
      setDeleting(false);
    }
  }

  return (
    <Dialog onOpenChange={() => setError("")}>
      <DialogTrigger asChild>
        <button type="button" className="rounded text-[13px] font-medium text-flag hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Delete
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this value?</DialogTitle>
          <DialogDescription>{description}. This can&apos;t be undone.</DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-sm text-flag">
            {error}
          </p>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button variant="destructive" onClick={remove} disabled={deleting}>
            {deleting ? "Deleting" : "Delete value"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
