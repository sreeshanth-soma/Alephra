"use client";

import { usePathname } from "next/navigation";

import Navbar from "@/components/Navbar";
import { AppShell } from "./app-shell";
import { isAppPath } from "./nav";

/** App pages get the new shell. Public pages keep the old navbar until they are redesigned (step 6, phase 7). */
export function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  if (isAppPath(pathname)) return <AppShell>{children}</AppShell>;
  return (
    <>
      <Navbar />
      {children}
    </>
  );
}
