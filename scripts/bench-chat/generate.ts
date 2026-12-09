// Turns a patient's schedule into reports shaped exactly like upload's output (ReportExtraction), plus `notes`
// (narrative text such as radiology impressions, which Phase 2 may add to extraction). Storyline values come from the
// schedule; everything else is a stable personal baseline with small noise, kept inside the normal band so it is
// never flagged by accident. Derived values (PCV, red cell indices, VLDL, total cholesterol, eGFR...) are computed
// from the inputs so a report is internally consistent. Flags are computed, never typed.
import type { ReportExtraction } from "../../lib/ai/report-schema";
import { FULL_BODY, LABS, PANELS, STANDARD, TESTS, type LabIndex, type NumericTest, type PanelKey, type Sex } from "./catalog";

export type Medicine = ReportExtraction["medicines"][number];

export type LabEntry = {
  date: string;
  lab: LabIndex;
  panels: PanelKey[] | "full";
  /** Canonical values (lab 0 units) or qualitative results for storyline tests. */
  set?: Record<string, number | string>;
};

export type DocEntry = {
  date: string;
  type: "Prescription" | "Radiology report" | "Discharge summary";
  facility: string;
  medicines?: Medicine[];
  notes: string;
  summary: string;
};

export type Entry = LabEntry | DocEntry;

export type PatientSpec = {
  id: string;
  sex: Sex;
  age: number;
  seed: number;
  /** Personal baselines (canonical units) for tests whose normal level matters to the story. */
  baseline: Record<string, number>;
  /** The 40 reports of 2023-2026, in date order. */
  schedule: Entry[];
  /** Values that hold for the 2019-2022 filler reports used at the 80-report scale. */
  fillerSet?: Record<string, number | string>;
};

export type BenchReport = ReportExtraction & {
  id: string;
  notes: string;
  /** Catalog key and canonical value for each entry in `tests` (same order). */
  keys: string[];
  canon: (number | string)[];
};

// ---------- deterministic randomness ----------
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- value helpers ----------
const isLab = (e: Entry): e is LabEntry => "lab" in e;

/** The band normal values are drawn from: well inside the reference interval. */
function normalBand(t: NumericTest, sex: Sex): [number, number] {
  const [lo, hi] = t.range[sex];
  if (hi === Infinity) return [lo * 1.1, lo * 1.35];
  if (lo === 0) return [hi * 0.45, hi * 0.85];
  const span = hi - lo;
  return [lo + span * 0.2, hi - span * 0.2];
}

function egfrFromCreatinine(scr: number, sex: Sex, age: number) {
  // CKD-EPI 2021 (race-free)
  const k = sex === "F" ? 0.7 : 0.9;
  const a = sex === "F" ? -0.241 : -0.302;
  const r = scr / k;
  return 142 * Math.min(r, 1) ** a * Math.max(r, 1) ** -1.2 * 0.9938 ** age * (sex === "F" ? 1.012 : 1);
}

/** Version of the generated data. 2 (2026-12-09): a value equal to the limit of a "< limit" range is high (it was
 *  normal in 1). Results files record the version they ran on, so re-scoring rebuilds the same data. */
export const DATA_VERSION = 2;

export function flagFor(key: string, value: number | string, sex: Sex, dataVersion = DATA_VERSION): ReportExtraction["tests"][number]["flag"] {
  const t = TESTS[key];
  if (t.kind === "qual") return value === t.normal ? "normal" : "abnormal";
  const [lo, hi] = t.range[sex];
  const v = value as number;
  if (v < lo) return "low";
  // A range printed "< hi" (lo is 0) excludes hi itself: triglycerides of 150 against "< 150" are high.
  if (v > hi || (dataVersion >= 2 && lo === 0 && v >= hi)) return "high";
  return "normal";
}

/** Printed form of a canonical value in a lab's units. */
export function printed(key: string, canonical: number, lab: LabIndex) {
  const t = TESTS[key] as NumericTest;
  return (canonical * (t.mult?.[lab] ?? 1)).toFixed(t.decimals[lab]);
}

function refText(t: NumericTest, sex: Sex, lab: LabIndex) {
  const [lo, hi] = t.range[sex];
  const m = t.mult?.[lab] ?? 1;
  const d = t.decimals[lab];
  if (hi === Infinity) return `> ${(lo * m).toFixed(d)}`;
  if (lo === 0) return `< ${(hi * m).toFixed(d)}`;
  return `${(lo * m).toFixed(d)} - ${(hi * m).toFixed(d)}`;
}

// ---------- one lab report ----------
function labValues(keys: string[], spec: PatientSpec, set: Record<string, number | string>, rand: () => number) {
  const v: Record<string, number | string> = {};
  const base = (key: string) => {
    if (key in set) return set[key];
    const t = TESTS[key];
    if (t.kind === "qual") return t.normal;
    const [lo, hi] = normalBand(t, spec.sex);
    const b = spec.baseline[key] ?? lo + (hi - lo) * 0.5;
    const noisy = b + (rand() - 0.5) * 0.12 * (hi - lo);
    return key in spec.baseline ? noisy : Math.min(hi, Math.max(lo, noisy));
  };
  const want = new Set(keys);
  const need = (k: string) => want.has(k);

  // Blood count: haemoglobin and MCV drive the red cell indices.
  const hb = base("hb") as number;
  const mcv = base("mcv") as number;
  const pcv = hb * 2.98 + (rand() - 0.5) * 0.6;
  const rbc = (pcv * 10) / mcv;
  Object.assign(v, { hb, mcv, pcv, rbc, mch: (hb * 10) / rbc, mchc: (hb * 100) / pcv });
  const wbc = base("wbc") as number;
  const eos = 2 + rand() * 2, mono = 4 + rand() * 3, baso = rand() * 0.8, lymph = 26 + rand() * 8;
  const neut = 100 - eos - mono - baso - lymph;
  Object.assign(v, { wbc, neut, lymph, eos, mono, baso, anc: (wbc * neut) / 100, alc: (wbc * lymph) / 100, aec: (wbc * eos) / 100 });

  // Lipids: LDL, HDL and triglycerides drive the rest (Friedewald).
  const ldl = base("ldl") as number, hdl = base("hdl") as number, tg = base("tg") as number;
  const tc = ldl + hdl + tg / 5;
  Object.assign(v, { ldl, hdl, tg, vldl: tg / 5, tc, nonhdl: tc - hdl, tchdl: tc / hdl });

  // Diabetes: glucose follows HbA1c.
  const a1c = base("hba1c") as number;
  const eag = 28.7 * a1c - 46.7;
  Object.assign(v, { hba1c: a1c, eag, fbs: eag * 0.85 + (rand() - 0.5) * 6, ppbs: eag * 1.15 + (rand() - 0.5) * 8 });

  // Liver and kidney.
  const tbil = base("tbil") as number, dbil = Math.min(0.25, tbil * 0.22);
  // Keep globulin (= protein - albumin) inside 2.3-3.2 so it is never flagged by accident.
  const tp = base("tp") as number, alb = Math.min(tp - 2.3, Math.max(tp - 3.2, base("alb") as number));
  Object.assign(v, { tbil, dbil, ibil: tbil - dbil, tp, alb, glob: tp - alb, ag: alb / (tp - alb) });
  const creat = base("creat") as number, urea = base("urea") as number;
  Object.assign(v, { creat, urea, bun: urea / 2.14, egfr: egfrFromCreatinine(creat, spec.sex, spec.age) });

  // Iron: saturation follows iron and TIBC.
  const iron = base("iron") as number, tibc = base("tibc") as number;
  Object.assign(v, { iron, tibc, tsat: (iron * 100) / tibc });

  for (const k of keys) if (!(k in v)) v[k] = base(k);
  for (const k of Object.keys(v)) if (!need(k)) delete v[k];
  return v;
}

function labReport(e: LabEntry, spec: PatientSpec, id: string, rand: () => number, heavy: boolean, dataVersion: number): BenchReport {
  // Heavy: every lab visit is a full checkup, keeping any special panel (e.g. the dengue test) as well.
  const full = e.panels === "full" || heavy;
  const panels = full ? [...FULL_BODY, ...(e.panels === "full" ? [] : e.panels.filter((p) => !FULL_BODY.includes(p)))] : (e.panels as PanelKey[]);
  const keys = [...new Set(panels.flatMap((p) => [...PANELS[p].tests]))];
  const values = labValues(keys, spec, e.set ?? {}, rand);
  const tests: BenchReport["tests"] = [];
  const canon: (number | string)[] = [];
  const seen = new Set<string>();
  for (const p of panels) {
    for (const key of PANELS[p].tests) {
      if (seen.has(key)) continue;
      seen.add(key);
      const t = TESTS[key];
      const raw = values[key];
      // Flag on the value as printed, the way a reader of the report (or the upload model) would.
      const shown = t.kind === "num" ? printed(key, raw as number, e.lab) : String(raw);
      const asCanon = t.kind === "num" ? Number(shown) / (t.mult?.[e.lab] ?? 1) : shown;
      tests.push({
        section: PANELS[p].sections[e.lab],
        name: t.names[e.lab],
        value: shown,
        unit: t.kind === "num" ? t.units[e.lab] : t.unit,
        refRange: t.kind === "num" ? refText(t, spec.sex, e.lab) : t.ref,
        flag: flagFor(key, asCanon, spec.sex, dataVersion),
        standardName: STANDARD[key],
      });
      canon.push(asCanon);
    }
  }
  const flagged = tests.filter((t) => t.flag !== "normal");
  const label = full ? "Comprehensive health checkup" : panels.map((p) => PANELS[p].label).join(" and ");
  const summary = flagged.length
    ? `This ${label.toLowerCase()} has ${flagged.length} result${flagged.length > 1 ? "s" : ""} outside the reference range: ` +
      flagged.map((t) => `${t.name} is ${t.flag === "abnormal" ? t.value : t.flag}`).join(", ") +
      `. The other ${tests.length - flagged.length} results are within range.`
    : `All ${tests.length} results in this ${label.toLowerCase()} are within the reference ranges.`;
  return {
    id,
    isMedicalReport: true,
    rejectReason: "",
    reportType: full ? "Lab report (comprehensive health checkup)" : `Lab report (${label})`,
    reportDate: e.date,
    facility: LABS[e.lab],
    tests,
    medicines: [],
    summary,
    notes: "",
    keys: [...seen],
    canon,
  };
}

function docReport(e: DocEntry, id: string): BenchReport {
  return {
    id,
    isMedicalReport: true,
    rejectReason: "",
    reportType: e.type,
    reportDate: e.date,
    facility: e.facility,
    tests: [],
    medicines: e.medicines ?? [],
    summary: e.summary,
    notes: e.notes,
    keys: [],
    canon: [],
  };
}

// ---------- filler history for the 80-report scale ----------
const FILLER_PANELS: (PanelKey[] | "full")[] = [
  ["cbc"], ["cbc", "esr"], ["lipid"], ["thyroid"], ["diabetes"], ["kft"], ["lft"], ["vitd"], ["urine"], ["cbc"], ["lipid"], ["diabetes"],
];

function fillerSchedule(spec: PatientSpec, rand: () => number): LabEntry[] {
  const out: LabEntry[] = [];
  for (let year = 2019; year <= 2022; year++) {
    out.push({ date: `${year}-01-${String(10 + Math.floor(rand() * 15)).padStart(2, "0")}`, lab: (year % 3) as LabIndex, panels: "full", set: spec.fillerSet });
    for (let i = 0; i < 9; i++) {
      const month = 2 + i + (i >= 5 ? 1 : 0);
      out.push({
        date: `${year}-${String(month).padStart(2, "0")}-${String(3 + Math.floor(rand() * 24)).padStart(2, "0")}`,
        lab: Math.floor(rand() * 3) as LabIndex,
        panels: FILLER_PANELS[Math.floor(rand() * FILLER_PANELS.length)],
        set: spec.fillerSet,
      });
    }
  }
  return out;
}

/**
 * All reports for a patient, oldest first: 40 filler (2019-2022) + the 40 scheduled (2023-2026).
 * `heavy` turns every lab visit into a ~70-test checkup: the stress case of a user whose reports are all long.
 */
export function generatePatient(spec: PatientSpec, { heavy = false, dataVersion = DATA_VERSION } = {}): BenchReport[] {
  const rand = rng(spec.seed);
  const entries: Entry[] = [...fillerSchedule(spec, rand), ...spec.schedule];
  entries.sort((a, b) => a.date.localeCompare(b.date));
  return entries.map((e, i) => {
    const id = `${spec.id}-r${String(i + 1).padStart(2, "0")}`;
    return isLab(e) ? labReport(e, spec, id, rand, heavy, dataVersion) : docReport(e, id);
  });
}

/** The most recent `n` reports (what a user with n reports would have). */
export const latest = (reports: BenchReport[], n: number) => reports.slice(-n);
