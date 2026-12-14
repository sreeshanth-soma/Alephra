import "server-only";
import { redirect } from "next/navigation";
import { sessionUser } from "@/lib/api";

/** The signed-in user's email, or a redirect to sign-in that comes back to `path`. */
export async function requireEmail(path: string): Promise<string> {
  const user = await sessionUser();
  if (!user) redirect(`/signin?callbackUrl=${encodeURIComponent(path)}`);
  return user.email;
}
