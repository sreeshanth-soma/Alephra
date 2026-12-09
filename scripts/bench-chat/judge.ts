// Second opinion on narrative answers (ultrasound, X-ray, discharge advice), where keyword checks are weakest.
// gpt-5.6-sol at high effort compares each answer with the report it should come from. Reported next to the
// automatic score, never mixed into it.
// Usage: npx tsx scripts/bench-chat/judge.ts --file=scripts/bench-results/chat-2026-12-08-pilot-p1.json
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { generateText, Output } from "ai";
import { z } from "zod";
import { reportModel } from "../../lib/ai/models";
import { APPROACHES, reportText } from "./approaches";
import { generatePatient, latest } from "./generate";
import { PATIENTS } from "./patients";
import { buildQuestions } from "./questions";
import type { Row } from "./run";

const root = path.resolve(__dirname, "../..");
createRequire(path.join(root, "package.json"))("@next/env").loadEnvConfig(root);
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=") as [string, string]));

const verdictSchema = z.object({
  verdict: z.enum(["correct", "incomplete", "wrong"]),
  unsupported: z.array(z.string()).describe("Statements in the answer that the report does not support; empty if none."),
  reason: z.string().describe("One sentence."),
});

const JUDGE = `You check a health assistant's answer against the patient's report it should be based on.
- "correct": it states what the report says that answers the question, and nothing the report doesn't support.
- "incomplete": nothing false, but it leaves out a finding or instruction from the report that answers the question.
- "wrong": it states something the report doesn't support, misreads a finding, or says there is no record when there is.
General advice to see a doctor is fine and is not "unsupported".`;

async function main() {
  if (!args.file) throw new Error("--file=<results json> is required");
  const file = path.resolve(args.file);
  const { rows, meta } = JSON.parse(await readFile(file, "utf8")) as { rows: Row[]; meta: { dataVersion?: number } };
  const dataVersion = meta.dataVersion ?? 1;
  const narrative = rows.filter((r) => r.kind === "narrative" && r.turn === 0 && !r.error);
  const sources = new Map<string, Map<string, { question: string; report: string }>>();
  const sourceFor = (patient: string, scale: string, id: string) => {
    const k = `${patient}@${scale}`;
    if (!sources.has(k)) {
      const { spec, story } = PATIENTS[patient as keyof typeof PATIENTS];
      const reports = latest(generatePatient(spec, { heavy: scale.endsWith("h"), dataVersion }), parseInt(scale, 10));
      const m = new Map<string, { question: string; report: string }>();
      for (const q of buildQuestions(reports, story, spec.seed)) {
        const r = q.source && reports.find((x) => x.id === q.source);
        if (r) m.set(q.id, { question: q.turns[0].text, report: reportText(r) });
      }
      sources.set(k, m);
    }
    return sources.get(k)!.get(id);
  };

  const judged: (Row & { verdict: string; unsupported: string[]; reason: string })[] = [];
  for (const row of narrative) {
    const src = sourceFor(row.patient, row.scale, row.question);
    if (!src) throw new Error(`No source report for ${row.patient}@${row.scale} ${row.question}`);
    const { output } = await generateText({
      model: reportModel(),
      system: JUDGE,
      prompt: `Report:\n${src.report}\n\nQuestion: ${src.question}\n\nAnswer:\n${row.answer}`,
      output: Output.object({ schema: verdictSchema }),
      providerOptions: { azure: { reasoningEffort: "high" } },
      maxRetries: 3,
    });
    judged.push({ ...row, ...output });
    console.log(`${row.patient}@${row.scale} r${row.run} ${row.approach} ${row.question}: judge ${output.verdict}, auto ${row.pass ? "pass" : "fail"}${output.unsupported.length ? ` | unsupported: ${output.unsupported.join("; ")}` : ""}`);
  }

  console.log("\napproach | judged correct | incomplete | wrong | auto pass | disagreements");
  for (const a of APPROACHES) {
    const j = judged.filter((r) => r.approach === a);
    if (!j.length) continue;
    const n = (v: string) => j.filter((r) => r.verdict === v).length;
    const disagree = j.filter((r) => (r.verdict === "correct") !== r.pass);
    console.log(`${a} | ${n("correct")}/${j.length} | ${n("incomplete")} | ${n("wrong")} | ${j.filter((r) => r.pass).length}/${j.length} | ${disagree.map((r) => `${r.question} r${r.run} (judge ${r.verdict}, auto ${r.pass ? "pass" : "fail"})`).join(", ") || "none"}`);
  }
  const out = file.replace(/\.json$/, ".judge.json");
  await writeFile(out, JSON.stringify(judged.map(({ patient, scale, run, approach, question, answer, pass, verdict, unsupported, reason }) => ({ patient, scale, run, approach, question, answer, autoPass: pass, verdict, unsupported, reason })), null, 1));
  console.log(`\nSaved ${path.relative(root, out)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
