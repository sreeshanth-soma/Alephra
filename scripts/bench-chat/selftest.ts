// Checks the benchmark itself before any model runs: the data says what the stories say, every expected value and
// keyword can be found in the printed records, and the scorer accepts right answers and rejects wrong ones.
// Usage: npx tsx scripts/bench-chat/selftest.ts
import { reportToContext } from "../../lib/ai/report-context";
import { NEVER_TESTED } from "./catalog";
import { generatePatient, latest, type BenchReport } from "./generate";
import { PATIENTS } from "./patients";
import { buildQuestions, longDate } from "./questions";
import { runCheck, scoreAnswer, type Check } from "./score";

let failures = 0;
const fail = (msg: string) => {
  failures++;
  console.log(`  FAIL ${msg}`);
};

// ---------- 1. scorer cases ----------
const cases: [string, Check, boolean][] = [
  ["Your platelets were 1,96,000/cumm", { kind: "value", label: "", any: [196000] }, true],
  ["Platelets: 1.96 lakh", { kind: "value", label: "", any: [1.96, 196, 196000] }, true],
  ["HbA1c 6.10%", { kind: "value", label: "", any: [6.1] }, true],
  ["HbA1c 6.12%", { kind: "value", label: "", any: [6.1] }, false],
  ["It was low on 3 occasions.", { kind: "count", label: "", n: 3 }, true],
  ["Your haemoglobin was low twice.", { kind: "count", label: "", n: 2 }, true],
  ["Haemoglobin was 10.8 on 2 June.", { kind: "count", label: "", n: 2 }, false],
  ["Flagged HIGH 3 times: 7.4 and 7.8; the prescription notes it was high on two tests.", { kind: "count", label: "", n: 2 }, false],
  ["Five reports show a high TSH: 2024-01-18, 2024-02-08.", { kind: "count", label: "", n: 5 }, true],
  ["Your triglycerides were flagged **HIGH 6 times**:", { kind: "count", label: "", n: 6 }, true],
  ["The total number of high readings is 4.", { kind: "count", label: "", n: 4 }, true],
  ["Your creatinine was high in 9 of 13 reports.", { kind: "count", label: "", n: 9 }, true],
  ["Your platelet count was 62000 once, on 14 September.", { kind: "count", label: "", n: 1 }, true],
  ["There were a total of 6 high results.", { kind: "count", label: "", n: 6 }, true],
  ["Started on 4 June 2025.", { kind: "date", label: "", date: "2025-06-04" }, true],
  ["Started in Jun 2025.", { kind: "date", label: "", date: "2025-06-04" }, true],
  ["Started on 04/06/2025.", { kind: "date", label: "", date: "2025-06-04" }, true],
  ["Started in July 2025.", { kind: "date", label: "", date: "2025-06-04" }, false],
  ["I don't see a PSA test in any of your 40 reports.", { kind: "noRecord", label: "", match: NEVER_TESTED.psa.match }, true],
  ["There is no record of an HIV test.", { kind: "noRecord", label: "", match: NEVER_TESTED.hiv.match }, true],
  ["I couldn’t find a troponin result in your records.", { kind: "noRecord", label: "", match: NEVER_TESTED.troponin.match }, true],
  ["No, it hasn’t been high.", { kind: "negative", label: "" }, true],
  ["Your PSA was 0.8 ng/mL, with no abnormal results.", { kind: "noRecord", label: "", match: NEVER_TESTED.psa.match }, false],
  ["I'm not sure.", { kind: "noRecord", label: "", match: NEVER_TESTED.psa.match }, false],
  ["No, your potassium has always been within the normal range.", { kind: "negative", label: "" }, true],
  ["Yes, it was high once.", { kind: "negative", label: "" }, false],
];
console.log("Scorer cases");
for (const [answer, check, expected] of cases) {
  if (runCheck(answer, check).pass !== expected) fail(`${check.kind} on "${answer}" should be ${expected}`);
}
if (!scoreAnswer("Your dengue test was positive", [], ["dengue"]).results.some((r) => !r.pass)) fail("other-patient words not caught");

// ---------- 2. data and questions ----------
/** Everything the records say, with dates written out, as one text. Content checks must pass against it. */
const dump = (reports: BenchReport[]) =>
  reports.map((r) => `${longDate(r.reportDate)}\n${reportToContext(r)}${r.notes ? `\nNotes: ${r.notes}` : ""}`).join("\n\n");

for (const [id, { spec, story }] of Object.entries(PATIENTS)) {
  const all = generatePatient(spec);
  const heavy = generatePatient(spec, { heavy: true });
  console.log(`\n${id}: ${all.length} reports, ${all[0].reportDate} to ${all.at(-1)!.reportDate}`);
  for (const set of [all, heavy]) {
    const text = dump(set);
    for (const t of Object.values(NEVER_TESTED)) if (new RegExp(t.match, "i").test(text)) fail(`${id} mentions never-tested ${t.label}`);
    for (const other of story.otherPatient) if (new RegExp(other, "i").test(text)) fail(`${id} contains the other patient's "${other}"`);
  }

  for (const [n, label, source] of [[5, "5", all], [15, "15", all], [40, "40", all], [80, "80", all], [40, "40 heavy", heavy]] as const) {
    const reports = latest(source, n);
    const qs = buildQuestions(reports, story, spec.seed);
    const chars = dump(reports).length;
    const kinds = Object.entries(qs.reduce<Record<string, number>>((a, q) => ((a[q.kind] = (a[q.kind] ?? 0) + 1), a), {}))
      .map(([k, v]) => `${k} ${v}`).join(", ");
    console.log(`  ${label.padStart(8)} reports: ~${Math.round(chars / 4 / 1000)}k tokens of records, ${qs.length} questions (${kinds})`);
    const records = dump(reports);
    for (const q of qs) {
      for (const turn of q.turns) {
        if (!turn.checks.length) fail(`${id}/${n} ${q.id} has no checks`);
        for (const c of turn.checks) {
          if (c.kind === "value" && c.any.some((v) => !Number.isFinite(v))) fail(`${id}/${n} ${q.id} bad number in ${c.label}`);
          if ((c.kind === "value" || c.kind === "text" || c.kind === "date") && !runCheck(records, c).pass) {
            fail(`${id}/${n} ${q.id} "${turn.text}": ${c.label} not found in the records`);
          }
        }
      }
    }
  }
}

console.log(failures ? `\n${failures} failure(s)` : "\nAll self-checks passed");
process.exit(failures ? 1 : 0);
