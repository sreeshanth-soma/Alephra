"use client";

import { forwardRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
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
import { cn } from "@/lib/utils";

/** YYYY-MM-DD in the viewer's own time zone. */
export const todayHere = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** A date and time typed into the form, in the viewer's time zone, as an instant. */
export const instantFrom = (date: string, time: string) => new Date(`${date}T${time}`).toISOString();

/** Sends one change and shows the page again with fresh data. Resolves to an error message, or "" when it worked. */
export function useSave() {
  const router = useRouter();
  return async function save(url: string, init: RequestInit & { json?: unknown } = {}): Promise<string> {
    const { json, ...rest } = init;
    try {
      const res = await fetch(url, {
        ...rest,
        ...(json !== undefined && { body: JSON.stringify(json), headers: { "Content-Type": "application/json" } }),
      });
      if (!res.ok) {
        const message = (await res.json().catch(() => null))?.error?.message;
        return typeof message === "string" ? message : "Couldn't save this. Try again.";
      }
      router.refresh();
      return "";
    } catch {
      return "Couldn't reach Alephra. Check your connection and try again.";
    }
  };
}

/** One Care section: a tile with its title, a line under it and its button. */
export function Section({
  id,
  title,
  description,
  actions,
  className,
  children,
}: {
  id: string;
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn("tile scroll-mt-6 px-5 pb-4 pt-5 sm:px-[26px] sm:pb-5 sm:pt-6", className)}>
      <div className="flex items-start justify-between gap-3">
        <h2 id={`${id}-title`} className="pt-1 text-[19px] leading-tight tracking-[-0.025em] sm:text-xl">
          {title}
        </h2>
        {actions && <div className="flex flex-none gap-2">{actions}</div>}
      </div>
      {description && <p className="mt-1 max-w-[560px] text-sm text-faint">{description}</p>}
      {children}
    </section>
  );
}

/** What a section says when it has nothing to list. */
export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 border-t border-border pt-3 text-[14.5px] text-muted-foreground">{children}</p>;
}

/** The small "Add" button at the top of a section: "Add" on phones, the full words from sm. A dialog's trigger, so it
 *  passes its ref on to the button. */
export const AddButton = forwardRef<HTMLButtonElement, { label: string } & React.ComponentPropsWithoutRef<typeof Button>>(function AddButton(
  { label, ...props },
  ref,
) {
  return (
    <Button ref={ref} variant="outline" size="sm" className="gap-1.5" aria-label={label} {...props}>
      <Plus className="h-4 w-4" aria-hidden />
      <span className="sm:hidden">Add</span>
      <span className="max-sm:hidden">{label}</span>
    </Button>
  );
});

/** A small text button in a row of actions. */
export const rowAction = (tone: "quiet" | "flag" = "quiet") =>
  cn(
    "inline-flex min-h-11 items-center rounded text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0",
    tone === "flag" ? "text-faint hover:text-flag" : "text-faint hover:text-foreground",
  );

export function FormError({ message }: { message: string }) {
  return message ? (
    <p role="alert" className="text-sm text-flag">
      {message}
    </p>
  ) : null;
}

/** "Delete" in a row, asking first. */
export function ConfirmDelete({ title, description, action, url }: { title: string; description: string; action: string; url: string }) {
  const save = useSave();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    const message = await save(url, { method: "DELETE" });
    setBusy(false);
    if (message) setError(message);
    else setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => (setOpen(o), setError(""))}>
      <DialogTrigger asChild>
        <button type="button" className={rowAction("flag")}>
          Delete
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description} This can&apos;t be undone.</DialogDescription>
        </DialogHeader>
        <FormError message={error} />
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button variant="destructive" onClick={remove} disabled={busy}>
            {busy ? "Deleting" : action}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** A dialog holding one form: the caller supplies the fields and what saving does. */
export function FormDialog({
  trigger,
  title,
  description,
  submit,
  onSubmit,
  children,
  open,
  onOpenChange,
}: {
  trigger?: React.ReactNode;
  title: string;
  description?: string;
  submit: string;
  /** Returns an error message, or "" when saved. */
  onSubmit: (form: FormData) => Promise<string>;
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [ownOpen, setOwnOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isOpen = open ?? ownOpen;
  const setOpen = (o: boolean) => {
    setError("");
    if (onOpenChange) onOpenChange(o);
    else setOwnOpen(o);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            const message = await onSubmit(new FormData(e.currentTarget));
            setBusy(false);
            if (message) setError(message);
            else setOpen(false);
          }}
        >
          {children}
          <FormError message={error} />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving" : submit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && <p className="text-[13px] text-muted-foreground">{hint}</p>}
    </div>
  );
}
