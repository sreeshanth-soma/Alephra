"use client";

import { useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useTheme } from "next-themes";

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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { prescriptionStorage } from "@/lib/prescription-storage";
import { BROWSER_COPY_KEYS, signOutAndForget } from "@/lib/sign-out";
import { cn } from "@/lib/utils";

/** Account menu: theme, clearing this device's saved entries, and sign-out. `compact` shows only the avatar. */
export function AccountMenu({ compact = false }: { compact?: boolean }) {
  const { data: session, status } = useSession();
  const { theme, setTheme } = useTheme();
  const [confirmClear, setConfirmClear] = useState(false);

  if (status === "loading") return <span className="block h-8 w-8 rounded-full bg-accent" aria-hidden />;
  if (!session?.user)
    return (
      <Button asChild variant="outline" size="sm" className={cn(!compact && "w-full")}>
        <Link href="/signin">Sign in</Link>
      </Button>
    );

  const { name, email } = session.user;
  const initial = (name || email || "?").trim().charAt(0).toUpperCase();

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          className={cn(
            "flex min-h-11 items-center gap-2.5 rounded-lg text-left text-sm text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
            compact ? "p-1.5" : "w-full px-2.5 py-2",
          )}
          aria-label="Account"
        >
          <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-accent text-[13px] font-semibold text-foreground">
            {initial}
          </span>
          {!compact && <span className="min-w-0 truncate">{email || name}</span>}
        </DropdownMenuTrigger>
        <DropdownMenuContent side={compact ? "bottom" : "top"} align={compact ? "end" : "start"} className="w-64">
          <DropdownMenuLabel className="px-2.5 py-2 font-normal">
            {name && <div className="font-medium text-foreground">{name}</div>}
            {email && <div className="truncate text-muted-foreground">{email}</div>}
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="bg-border" />
          <DropdownMenuLabel className="px-2.5 pb-0.5 pt-1.5 text-xs font-medium text-muted-foreground">Theme</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
            <DropdownMenuRadioItem value="system">Same as device</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator className="bg-border" />
          <DropdownMenuItem asChild>
            <Link href="/privacy">Privacy</Link>
          </DropdownMenuItem>
          <DropdownMenuItem className="text-flag focus:text-flag" onSelect={() => setConfirmClear(true)}>
            Clear data saved on this device
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => signOutAndForget()}>Sign out</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clear data saved on this device?</DialogTitle>
            <DialogDescription>
              This removes what Alephra keeps in this browser: your Ask conversation, copies of your records, and any
              reminders and appointments that were saved only here. Everything in your account stays, including your
              reports, vitals and what you added on Care. This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              variant="destructive"
              onClick={async () => {
                for (const key of [...BROWSER_COPY_KEYS, "alephra.reminders", "alephra.appointments"]) localStorage.removeItem(key);
                await prescriptionStorage.clearAllPrescriptions().catch(() => {});
                // Pages read these entries once on load, so reload to show the cleared state.
                window.location.reload();
              }}
            >
              Clear data
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
