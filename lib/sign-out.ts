"use client";

import { signOut } from "next-auth/react";
import { prescriptionStorage } from "@/lib/prescription-storage";

/** This browser's copies of the signed-in person's health data: the Ask conversation and the old Voice page's. */
export const CONVERSATION_KEYS = ["alephra-chat-messages", "alephra-voice-messages"];

/**
 * Sign out and remove this browser's copies of the person's data, so whoever signs in next on the same device doesn't
 * see their questions, answers or report list. Everything is still in their account.
 */
export async function signOutAndForget() {
  for (const key of CONVERSATION_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {}
  }
  await prescriptionStorage.clearAllPrescriptions().catch(() => {});
  await signOut({ callbackUrl: "/" });
}
