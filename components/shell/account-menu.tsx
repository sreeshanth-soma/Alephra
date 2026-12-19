"use client";

import { useEffect, useState } from "react";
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
import { readBody, saveBody, type Sex } from "@/lib/body/model";
import { DeleteAccountDialog } from "./delete-account-dialog";

/**
 * Account menu behind the round avatar: which body Home shows, theme, clearing this device's saved entries, deleting the
 * account, and sign-out.
 */
export function AccountMenu() {
  const { data: session, status } = useSession();
  const { theme, setTheme } = useTheme();
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [body, setBody] = useState<Sex>("f");
  useEffect(() => setBody(readBody()), []);

  if (status === "loading") return <span className="block h-10 w-10 rounded-full bg-surface-2" aria-hidden />;
  if (!session?.user)
    return (
      <Button asChild variant="outline" size="sm">
        <Link href="/signin">Sign in</Link>
      </Button>
    );

  const { name, email } = session.user;
  const initial = (name || email || "?").trim().charAt(0).toUpperCase();

  return (
    <>
      {/* Not modal: a modal menu that opens a dialog leaves pointer-events: none on the body after the dialog
          closes, which froze the page after Cancel in both dialogs below. */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          className="grid h-11 w-11 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring lg:h-10 lg:w-10"
          aria-label="Account"
        >
          <span className="grid h-10 w-10 place-items-center rounded-full bg-surface-2 text-[13px] font-semibold text-muted-foreground hover:text-foreground">
            {initial}
          </span>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="bottom" align="end" className="w-64">
          <DropdownMenuLabel className="px-3 py-2 font-normal">
            {name && <div className="font-medium text-foreground">{name}</div>}
            {email && <div className="truncate text-muted-foreground">{email}</div>}
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="bg-border" />
          <DropdownMenuLabel className="px-3 pb-0.5 pt-1.5 text-xs font-medium text-faint">Body on Home, this browser only</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={body}
            onValueChange={(v) => {
              setBody(v as Sex);
              saveBody(v as Sex);
            }}
          >
            <DropdownMenuRadioItem value="f">Female</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="m">Male</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator className="bg-border" />
          <DropdownMenuLabel className="px-3 pb-0.5 pt-1.5 text-xs font-medium text-faint">Theme</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
            <DropdownMenuRadioItem value="system">Same as device</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator className="bg-border" />
          <DropdownMenuItem asChild>
            <Link href="/privacy">Privacy</Link>
          </DropdownMenuItem>
          <DropdownMenuItem className="text-out-text focus:text-out-text" onSelect={() => setConfirmClear(true)}>
            Clear data saved on this device
          </DropdownMenuItem>
          <DropdownMenuItem className="text-out-text focus:text-out-text" onSelect={() => setConfirmDelete(true)}>
            Delete my account and all my data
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

      {email && <DeleteAccountDialog open={confirmDelete} onOpenChange={setConfirmDelete} email={email} />}
    </>
  );
}
