import { createAzure } from "@ai-sdk/azure";

// One Foundry deployment per job. Each job's endpoint and key are copied from that deployment's page in Foundry.
// The full Target URI is fine: only its host is used, and the AI SDK calls the v1 API on that host.
// Env is read on first use, not at import, so scripts can load .env.local before calling in.
type Job = "REPORT" | "CHAT" | "EMBED";

const providers = new Map<Job, ReturnType<typeof createAzure>>();

function azureFor(job: Job) {
  let provider = providers.get(job);
  if (!provider) {
    const endpoint = process.env[`AZURE_${job}_ENDPOINT`];
    const apiKey = process.env[`AZURE_${job}_API_KEY`];
    if (!endpoint || !apiKey) throw new Error(`AZURE_${job}_ENDPOINT and AZURE_${job}_API_KEY must be set`);
    provider = createAzure({ baseURL: `https://${new URL(endpoint).hostname}/openai`, apiKey });
    providers.set(job, provider);
  }
  return provider;
}

// Reasoning effort per job (AZURE_EFFORT_*). Higher = more thinking before answering: slower, sometimes more accurate.
// Accepted values (checked against Azure 2026-12-08): gpt-6-luna and gpt-5.6-sol take none, low, medium, high, xhigh,
// max; gpt-6-astra starts at low. "minimal" is rejected by all three. Azure rejects the request on an unsupported
// value, so re-run scripts/bench-models.ts after changing one.
const EFFORTS = ["none", "low", "medium", "high", "xhigh", "max"] as const;
type Effort = (typeof EFFORTS)[number];

function effort(name: string, fallback: Effort): Effort {
  const value = process.env[name]?.trim();
  if (!value) return fallback;
  if (!(EFFORTS as readonly string[]).includes(value)) {
    throw new Error(`${name} must be one of ${EFFORTS.join(", ")}; got "${value}"`);
  }
  return value as Effort;
}

/** Reads the uploaded PDF or photo into structured data. */
export const reportModel = () => azureFor("REPORT")(process.env.AZURE_DEPLOY_REPORT || "gpt-5.6-sol");

/** Default "low": the model has to judge values against ranges; see docs/benchmarks.md for none vs low. */
export const reportProviderOptions = () => ({ azure: { reasoningEffort: effort("AZURE_EFFORT_REPORT", "low") } });

export const chatModel = () => azureFor("CHAT")(process.env.AZURE_DEPLOY_CHAT || "gpt-6-luna");

/** Default "none": flags are decided at upload, so chat doesn't need to reason, and the first word comes sooner. */
export const chatProviderOptions = () => ({ azure: { reasoningEffort: effort("AZURE_EFFORT_CHAT", "none") } });

export const voiceModel = () => azureFor("CHAT")(process.env.AZURE_DEPLOY_VOICE || "gpt-6-luna");

/** Default "none": voice needs the lowest latency. */
export const voiceProviderOptions = () => ({ azure: { reasoningEffort: effort("AZURE_EFFORT_VOICE", "none") } });

export const embeddingModel = () =>
  azureFor("EMBED").embedding(process.env.AZURE_DEPLOY_EMBED || "text-embedding-3-large");

/**
 * text-embedding-3-large shortened to 1024 dimensions (no zero-padding). Reports store their embedding at this size
 * (MedicalReport.descriptorEmbedding), so changing it means re-embedding every stored report.
 */
export const EMBEDDING_DIMENSIONS = 1024;
export const embeddingProviderOptions = { openai: { dimensions: EMBEDDING_DIMENSIONS } };
