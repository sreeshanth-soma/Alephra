"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { GoogleSignIn } from "@/components/public/google-sign-in";

// NextAuth sends ?error= with one of its codes when sign-in fails.
const ERRORS: Record<string, string> = {
  AccessDenied: "Google sign-in was cancelled or not allowed.",
  Configuration: "Sign-in isn't working right now. Please try again later.",
};
const DEFAULT_ERROR = "Google sign-in didn't finish. Please try again.";

/** A page on this site to return to. NextAuth passes full URLs; anything off this site goes to Overview. */
function returnPath(raw: string | null) {
  if (!raw || typeof window === "undefined") return "/dashboard";
  try {
    const url = new URL(raw, window.location.origin);
    return url.origin === window.location.origin ? `${url.pathname}${url.search}${url.hash}` : "/dashboard";
  } catch {
    return "/dashboard";
  }
}

const link = "rounded font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default function SignInPageContent() {
  const params = useSearchParams();
  const router = useRouter();
  const { status } = useSession();
  const callbackUrl = returnPath(params.get("callbackUrl"));
  const error = params.get("error");

  // Already signed in: go where the visitor was headed.
  useEffect(() => {
    if (status === "authenticated") router.replace(callbackUrl);
  }, [status, callbackUrl, router]);

  return (
    <div className="mx-auto w-full max-w-[420px] px-5 pb-20 pt-14 sm:pt-24">
      <h1 className="font-serif text-[34px] font-normal leading-[1.1] tracking-[-0.015em] sm:text-[40px]">Sign in to Alephra</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
        Use your Google account. Your reports are saved to it, and no other account can open them.
      </p>
      {error && (
        <p role="alert" className="mt-6 rounded-md border border-flag/40 bg-flag-tint/40 px-3.5 py-2.5 text-sm">
          {ERRORS[error] ?? DEFAULT_ERROR}
        </p>
      )}
      <div className="mt-8 grid">
        <GoogleSignIn callbackUrl={callbackUrl} />
      </div>
      <p className="mt-6 text-[13px] leading-relaxed text-muted-foreground">
        By signing in, you agree to the{" "}
        <Link href="/terms" className={link}>
          Terms of Service
        </Link>{" "}
        and the{" "}
        <Link href="/privacy" className={link}>
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
