import "server-only";
import { redirect } from "next/navigation";
import { sessionUser } from "@/lib/api";

/** The signed-in user's email, or a redirect to sign-in that comes back to `path`. */
export async function requireEmail(path: string): Promise<string> {
  const user = await sessionUser();
  if (!user) redirect(`/signin?callbackUrl=${encodeURIComponent(path)}`);
  return user.email;
}

/** The signed-in user's email and first name (null when the account has none), or a redirect to sign-in. */
export async function requireUser(path: string): Promise<{ email: string; firstName: string | null }> {
  const user = await sessionUser();
  if (!user) redirect(`/signin?callbackUrl=${encodeURIComponent(path)}`);
  const first = user.name?.trim().split(/\s+/)[0] ?? "";
  return { email: user.email, firstName: first && !first.includes("@") ? first : null };
}
