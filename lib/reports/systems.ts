// Body systems: how Results, the test page and Home group a user's tests. One mapping from the catalogue's panels
// (lib/ai/standard-tests.ts) to the groups people know. Kidneys and urine takes the electrolytes and the urine
// routine because Indian labs print them with the kidney test, so a group's count matches the report it came from.
// Safe for server and client code: it reads no data itself.
import type { TestHistory } from "./results";
import { isOutOfRange } from "./format";

export const OTHER_PANEL = "Other";
export const ENTERED_PANEL = "Entered by you";

export type SystemKey =
  | "kidneys" | "heart" | "blood" | "liver" | "sugar" | "thyroid" | "vitamins"
  | "hormones" | "infection" | "tumour" | "pancreas" | "other" | "entered";

export type System = {
  key: SystemKey;
  name: string;
  /** The heading over a test's neighbours on its page: "Other kidney and urine tests". */
  others: string;
  panels: string[];
};

/** In the order groups are listed when none needs a look. */
export const SYSTEMS: System[] = [
  { key: "kidneys", name: "Kidneys and urine", others: "Other kidney and urine tests", panels: ["Kidney function", "Electrolytes and minerals", "Urine"] },
  { key: "heart", name: "Heart and cholesterol", others: "Other heart and cholesterol tests", panels: ["Lipid profile", "Heart"] },
  { key: "blood", name: "Blood count and iron", others: "Other blood count and iron tests", panels: ["Complete blood count", "Iron studies", "Coagulation"] },
  { key: "liver", name: "Liver", others: "Other liver tests", panels: ["Liver function"] },
  { key: "sugar", name: "Blood sugar", others: "Other blood sugar tests", panels: ["Diabetes"] },
  { key: "thyroid", name: "Thyroid", others: "Other thyroid tests", panels: ["Thyroid profile"] },
  { key: "vitamins", name: "Vitamins", others: "Other vitamin tests", panels: ["Vitamins"] },
  { key: "hormones", name: "Hormones", others: "Other hormone tests", panels: ["Hormones"] },
  { key: "infection", name: "Infection and inflammation", others: "Other infection and inflammation tests", panels: ["Infection and inflammation"] },
  { key: "tumour", name: "Tumour markers", others: "Other tumour marker tests", panels: ["Tumour markers"] },
  { key: "pancreas", name: "Pancreas", others: "Other pancreas tests", panels: ["Pancreas"] },
  { key: "other", name: "Other tests", others: "Other tests", panels: [OTHER_PANEL] },
  { key: "entered", name: ENTERED_PANEL, others: "Other results you entered", panels: [ENTERED_PANEL] },
];

const BY_PANEL = new Map(SYSTEMS.flatMap((s) => s.panels.map((p) => [p, s] as const)));
const OTHER = SYSTEMS.find((s) => s.key === "other")!;

export const systemOf = (panel: string): System => BY_PANEL.get(panel) ?? OTHER;
export const findSystem = (key: string | undefined) => SYSTEMS.find((s) => s.key === key);

/**
 * Where a test's latest result stands. "out": outside its range, in the last year. "old": outside its range, but
 * tested over a year ago, so it may have changed. "in": inside its range. "none": no range printed.
 */
export type ResultState = "out" | "old" | "in" | "none";

/** The same day a year before `today` (both YYYY-MM-DD). */
export const yearBefore = (today: string) => `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`;

export function stateOf(point: { flag: string; date: string }, today: string): ResultState {
  if (isOutOfRange(point.flag)) return point.date < yearBefore(today) ? "old" : "out";
  return point.flag === "normal" ? "in" : "none";
}

const RANK: Record<ResultState, number> = { out: 0, old: 1, in: 2, none: 3 };

export type SystemGroup = {
  system: System;
  /** Outside range first, then outside range over a year ago, then in range, then no range; catalogue order within. */
  tests: { test: TestHistory; state: ResultState }[];
  out: number;
  old: number;
  inRange: number;
  /** Tests whose latest result has a range. */
  ranged: number;
};

/** The user's tests by body system: groups with results outside range first, most of them first. */
export function groupBySystem(tests: TestHistory[], today: string): SystemGroup[] {
  const groups = new Map<SystemKey, SystemGroup>();
  for (const test of tests) {
    const system = test.entered ? findSystem("entered")! : systemOf(test.panel);
    const g = groups.get(system.key) ?? { system, tests: [], out: 0, old: 0, inRange: 0, ranged: 0 };
    const state = stateOf(test.points.at(-1)!, today);
    g.tests.push({ test, state });
    if (state === "out") g.out++;
    if (state === "old") g.old++;
    if (state === "in") g.inRange++;
    if (state !== "none") g.ranged++;
    groups.set(system.key, g);
  }
  for (const g of groups.values()) g.tests.sort((a, b) => RANK[a.state] - RANK[b.state]);
  const order = (g: SystemGroup) => SYSTEMS.indexOf(g.system);
  return [...groups.values()].sort((a, b) => b.out - a.out || b.old - a.old || order(a) - order(b));
}
