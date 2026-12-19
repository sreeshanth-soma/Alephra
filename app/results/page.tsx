import { redirect } from "next/navigation";

// Results was merged into Home on 19 Dec 2026. Old links keep their chip: ?system=kidneys opens Home at that system,
// ?show=outside at Outside range (where Home opens), and plain /results at All tests, which it used to show.
export default function ResultsPage({ searchParams }: { searchParams: { system?: string; show?: string } }) {
  const q = new URLSearchParams();
  if (searchParams.system) q.set("system", searchParams.system);
  else if (searchParams.show !== "outside") q.set("show", "all");
  const rest = q.toString();
  redirect(rest ? `/dashboard?${rest}` : "/dashboard");
}
