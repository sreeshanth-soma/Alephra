"use client";

import { signOut } from "next-auth/react";
import { prescriptionStorage } from "@/lib/prescription-storage";

/**
 * This browser's copies of the signed-in person's health data: the Ask conversation, the old Voice page's, and what
 * the old Care page cached. Reminders and appointments saved only in this browser aren't here: they have no other copy,
 * so Care lists them until the person adds or removes them.
 */
export const BROWSER_COPY_KEYS = [
  "alephra-chat-messages",
  "alephra-voice-messages",
  "alephra.vitals",
  "alephra.labs",
  "alephra.prescriptions",
  "alephra.medicineStock",
  "alephra.customFrequency",
  "alephra.favoriteMedicines",
  "alephra.cart",
  "alephra.vitalsNotes",
  "alephra.migrated",
  // Which body Home shows: not health data, but it says something about the person, so it goes with them.
  "alephra.body",
];

/**
 * Sign out and remove this browser's copies of the person's data, so whoever signs in next on the same device doesn't
 * see their questions, answers or report list. Everything is still in their account.
 */
export async function signOutAndForget() {
  for (const key of BROWSER_COPY_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {}
  }
  await prescriptionStorage.clearAllPrescriptions().catch(() => {});
  await signOut({ callbackUrl: "/" });
}
