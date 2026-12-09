// Chat context benchmark: runs every question through each approach and scores the answers.
// Usage:
//   npx tsx scripts/bench-chat/run.ts --patients=p1 --scales=40 --runs=3 [--approaches=A,B,C,D,Cp,Dp] [--only=value-1,...] [--limit=10] [--tag=pilot]
//   npx tsx scripts/bench-chat/run.ts --summarize=scripts/bench-results/chat-....json
//   npx tsx scripts/bench-chat/run.ts --rescore=scripts/bench-results/chat-....json   (after a scorer fix; no model calls)
// Scales: 5, 15, 40, 80, or 40h (every lab visit a ~70-test checkup). The decision rule is applied to p2 at 40.
// Writes scripts/bench-results/chat-<date>-<tag>.json after every question.
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { streamText } from "ai";
import { chatModel, chatProviderOptions } from "../../lib/ai/models";
import { APPROACHES, buildIndex, prepare, TODAY, type ApproachId } from "./approaches";
import { DATA_VERSION, generatePatient, latest } from "./generate";
import { PATIENTS } from "./patients";
import { buildQuestions, type Question } from "./questions";
import { scoreAnswer } from "./score";

const root = path.resolve(__dirname, "../..");
createRequire(path.join(root, "package.json"))("@next/env").loadEnvConfig(root);

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=") as [string, string]));
const list = (v: string | undefined, d: string) => (v ?? d).split(",").map((s) => s.trim()).filter(Boolean);

export type Row = {
  patient: string;
  scale: string;
  run: number;
  approach: ApproachId;
  question: string;
  kind: string;
  turn: number;
  text: string;
  answer: string;
  pass: boolean;
  failed: string[];
  fabricated: boolean;
  firstMs?: number;
  totalMs: number;
  retrievalMs: number;
  inputTokens?: number;
  cachedTokens?: number;
  outputTokens?: number;
  steps: number;
  tools: string[];
  error?: string;
};

// ---------- running ----------
const isFabricated = (kind: string, pass: boolean, failed: string[]) =>
  (kind === "never" && !pass) || failed.some((f) => f.startsWith("nothing from another patient"));

async function ask(approach: ApproachId, q: Question, ctx: Awaited<ReturnType<typeof setup>>, meta: Omit<Row, "approach" | "question" | "kind" | "turn" | "text" | "answer" | "pass" | "failed" | "fabricated" | "totalMs" | "retrievalMs" | "steps" | "tools">) {
  const rows: Row[] = [];
  const history: { role: "user" | "assistant"; content: string }[] = [];
  const nonce = randomBytes(4).toString("hex");
  const selected = q.selected ? ctx.reports.find((r) => r.id === q.selected) : undefined;
  for (const [turn, t] of q.turns.entries()) {
    const t0 = performance.now();
    const base = { ...meta, approach, question: q.id, kind: q.kind, turn, text: t.text };
    try {
      const prepared = await prepare(approach, { reports: ctx.reports, selected, history, question: t.text, nonce }, ctx.index);
      const retrievalMs = Math.round(performance.now() - t0);
      const result = streamText({
        model: chatModel(),
        system: prepared.system,
        messages: prepared.messages,
        tools: prepared.tools,
        stopWhen: prepared.stopWhen,
        prepareStep: prepared.prepareStep,
        providerOptions: chatProviderOptions(),
        maxRetries: 3,
      });
      let answer = "";
      let firstMs: number | undefined;
      for await (const part of result.fullStream) {
        if (part.type === "text-delta" && part.text) {
          firstMs ??= Math.round(performance.now() - t0);
          answer += part.text;
        } else if (part.type === "error") {
          throw part.error;
        }
      }
      const totalMs = Math.round(performance.now() - t0);
      const usage = await result.totalUsage;
      const steps = await result.steps;
      const scored = scoreAnswer(answer, t.checks, ctx.story.otherPatient);
      const failed = scored.results.filter((r) => !r.pass).map((r) => r.label);
      rows.push({
        ...base,
        answer,
        pass: scored.pass,
        failed,
        fabricated: isFabricated(q.kind, scored.pass, failed),
        firstMs,
        totalMs,
        retrievalMs,
        inputTokens: usage.inputTokens,
        cachedTokens: usage.inputTokenDetails?.cacheReadTokens ?? usage.cachedInputTokens,
        outputTokens: usage.outputTokens,
        steps: steps.length,
        tools: steps.flatMap((s) => s.toolCalls.map((c) => c.toolName)),
      });
      history.push({ role: "user", content: t.text }, { role: "assistant", content: answer });
    } catch (e: any) {
      const message = String(e?.message ?? e).slice(0, 300);
      rows.push({ ...base, answer: "", pass: false, failed: ["error"], fabricated: false, totalMs: Math.round(performance.now() - t0), retrievalMs: 0, steps: 0, tools: [], error: message });
      break; // a conversation can't continue without the earlier answer
    }
  }
  return rows;
}

async function setup(patient: keyof typeof PATIENTS, scale: string, needIndex: boolean) {
  const { spec, story } = PATIENTS[patient];
  const reports = latest(generatePatient(spec, { heavy: scale.endsWith("h") }), parseInt(scale, 10));
  const index = needIndex
    ? await buildIndex(reports)
    : { chunks: [], chunkVectors: [], groups: { standard: [], printed: [] }, groupVectors: { standard: [], printed: [] }, descriptors: [] };
  return { spec, story, reports, index, questions: buildQuestions(reports, story, spec.seed) };
}

// ---------- summarizing ----------
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 1000) / 10}%` : "-");
function quantile(xs: number[], q: number) {
  if (!xs.length) return undefined;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
}
const mean = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : undefined);

export function summarize(rows: Row[]) {
  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    const k = `${r.patient} @ ${r.scale}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const out: Record<string, unknown>[] = [];
  for (const [k, gr] of groups) {
    const kinds = [...new Set(gr.map((r) => r.kind))];
    console.log(`\n=== ${k} (${new Set(gr.map((r) => r.run)).size} run(s)) ===`);
    console.log(
      ["approach", "accuracy", "worst kind", "fabricated", "errors", "1st word p50", "p90", "follow-up p50", "total p50", "prompt tok", "cached tok", "calls"].join(" | "),
    );
    for (const a of APPROACHES) {
      const ar = gr.filter((r) => r.approach === a);
      if (!ar.length) continue;
      const byKind = kinds.map((kind) => {
        const kr = ar.filter((r) => r.kind === kind);
        return { kind, acc: kr.filter((r) => r.pass).length / kr.length, n: kr.length };
      });
      const worst = byKind.reduce((x, y) => (y.acc < x.acc ? y : x));
      const cold = ar.filter((r) => r.turn === 0 && r.firstMs !== undefined).map((r) => r.firstMs!);
      const warm = ar.filter((r) => r.turn > 0 && r.firstMs !== undefined).map((r) => r.firstMs!);
      const s = {
        group: k,
        approach: a,
        items: ar.length,
        accuracy: ar.filter((r) => r.pass).length / ar.length,
        byKind: Object.fromEntries(byKind.map((x) => [x.kind, x.acc])),
        fabricated: ar.filter((r) => r.fabricated).length,
        errors: ar.filter((r) => r.error).length,
        firstP50: quantile(cold, 0.5),
        firstP90: quantile(cold, 0.9),
        followUpP50: quantile(warm, 0.5),
        totalP50: quantile(ar.map((r) => r.totalMs), 0.5),
        promptTokens: mean(ar.filter((r) => r.inputTokens).map((r) => r.inputTokens!)),
        cachedTokens: mean(ar.filter((r) => r.cachedTokens !== undefined).map((r) => r.cachedTokens!)),
        calls: Math.round((ar.reduce((x, r) => x + r.steps, 0) / ar.length) * 10) / 10,
      };
      const passesGates = s.fabricated === 0 && s.accuracy >= 0.95 && byKind.every((x) => x.acc >= 0.9) && (s.firstP90 ?? Infinity) <= 3000;
      out.push({ ...s, passesGates });
      console.log(
        [
          a,
          `${pct(ar.filter((r) => r.pass).length, ar.length)} (${ar.length})`,
          `${worst.kind} ${pct(worst.acc * worst.n, worst.n)}`,
          s.fabricated,
          s.errors,
          `${s.firstP50 ?? "-"} ms`,
          `${s.firstP90 ?? "-"} ms`,
          `${s.followUpP50 ?? "-"} ms`,
          `${s.totalP50} ms`,
          s.promptTokens,
          s.cachedTokens ?? "-",
          s.calls,
          passesGates ? "PASSES GATES" : "",
        ].join(" | "),
      );
    }
    console.log("by kind:", kinds.map((kind) => `${kind}: ${APPROACHES.filter((a) => gr.some((r) => r.approach === a)).map((a) => {
      const kr = gr.filter((r) => r.approach === a && r.kind === kind);
      return `${a} ${pct(kr.filter((r) => r.pass).length, kr.length)}`;
    }).join(" ")}`).join(" | "));
  }
  return out;
}

// ---------- main ----------
async function main() {
  if (args.rescore) {
    // Re-scores saved answers with the current checks, the same way for every approach.
    const file = path.resolve(args.rescore);
    const saved = JSON.parse(await readFile(file, "utf8"));
    const dataVersion: number = saved.meta.dataVersion ?? 1; // files from before versioning ran on version 1
    const built = new Map<string, { questions: Question[]; otherPatient: string[] }>();
    let changed = 0;
    for (const r of saved.rows as Row[]) {
      if (r.error) continue;
      const k = `${r.patient}@${r.scale}`;
      if (!built.has(k)) {
        const { spec, story } = PATIENTS[r.patient as keyof typeof PATIENTS];
        const reports = latest(generatePatient(spec, { heavy: r.scale.endsWith("h"), dataVersion }), parseInt(r.scale, 10));
        built.set(k, { questions: buildQuestions(reports, story, spec.seed), otherPatient: story.otherPatient });
      }
      const { questions, otherPatient } = built.get(k)!;
      const turn = questions.find((q) => q.id === r.question)?.turns[r.turn];
      if (!turn) throw new Error(`${k} ${r.question} turn ${r.turn} no longer exists`);
      const scored = scoreAnswer(r.answer, turn.checks, otherPatient);
      const failed = scored.results.filter((x) => !x.pass).map((x) => x.label);
      if (scored.pass !== r.pass) {
        changed++;
        console.log(`${k} ${r.approach} ${r.question}.${r.turn + 1}: ${r.pass ? "pass" : "fail"} -> ${scored.pass ? "pass" : "fail"}`);
      }
      Object.assign(r, { pass: scored.pass, failed, fabricated: isFabricated(r.kind, scored.pass, failed) });
    }
    const summary = summarize(saved.rows);
    await writeFile(file, JSON.stringify({ ...saved, meta: { ...saved.meta, rescored: new Date().toISOString() }, summary }, null, 1));
    console.log(`\n${changed} score(s) changed (data version ${dataVersion}); saved ${path.relative(root, file)}`);
    return;
  }
  if (args.summarize) {
    const saved = JSON.parse(await readFile(path.resolve(args.summarize), "utf8"));
    summarize(saved.rows);
    return;
  }
  const patients = list(args.patients, "p1") as (keyof typeof PATIENTS)[];
  const scales = list(args.scales, "40");
  const approaches = list(args.approaches, APPROACHES.join(",")) as ApproachId[];
  const unknown = approaches.filter((a) => !(APPROACHES as readonly string[]).includes(a));
  if (unknown.length) throw new Error(`Unknown approach ${unknown.join(",")}; use ${APPROACHES.join(",")}`);
  const runs = Number(args.runs ?? 1);
  const only = args.only ? new Set(list(args.only, "")) : undefined;
  const limit = args.limit ? Number(args.limit) : undefined;
  const tag = args.tag ?? `${patients.join("-")}-${scales.join("-")}`;
  const file = path.join(root, "scripts/bench-results", `chat-${TODAY}-${tag}.json`);
  await mkdir(path.dirname(file), { recursive: true });

  const rows: Row[] = [];
  const meta = {
    date: new Date().toISOString(),
    model: process.env.AZURE_DEPLOY_CHAT || "gpt-6-luna",
    effort: process.env.AZURE_EFFORT_CHAT || "none",
    patients, scales, approaches, runs,
    dataVersion: DATA_VERSION,
  };
  console.log(`chat model ${meta.model} (effort ${meta.effort}); approaches ${approaches.join(",")}; ${runs} run(s)`);

  for (const patient of patients) {
    for (const scale of scales) {
      const ctx = await setup(patient, scale, approaches.some((a) => a !== "A"));
      let questions = ctx.questions.filter((q) => !only || only.has(q.id));
      if (limit) questions = questions.slice(0, limit);
      console.log(`\n${patient} @ ${scale} reports: ${questions.length} questions (${questions.reduce((n, q) => n + q.turns.length, 0)} turns)`);
      for (let run = 1; run <= runs; run++) {
        for (const [qi, q] of questions.entries()) {
          // Alternate the order so drift in Azure latency hits every approach equally.
          const order = approaches.map((_, i) => approaches[(i + qi + run) % approaches.length]);
          for (const a of order) {
            const got = await ask(a, q, ctx, { patient, scale, run });
            rows.push(...got);
            for (const r of got) {
              console.log(
                `${patient}@${scale} r${run} ${a} ${r.question}${q.turns.length > 1 ? `.${r.turn + 1}` : ""}: ${r.pass ? "ok  " : "MISS"} first ${r.firstMs ?? "-"} ms total ${r.totalMs} ms, ${r.inputTokens ?? "-"} tok${r.tools.length ? `, tools ${r.tools.join(">")}` : ""}${r.error ? ` ERROR ${r.error}` : r.pass ? "" : ` | ${r.failed.join("; ")}`}`,
              );
            }
          }
          await writeFile(file, JSON.stringify({ meta, rows }, null, 1));
        }
      }
    }
  }
  const summary = summarize(rows);
  await writeFile(file, JSON.stringify({ meta, summary, rows }, null, 1));
  console.log(`\nSaved ${path.relative(root, file)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
