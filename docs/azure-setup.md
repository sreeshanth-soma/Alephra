# Azure setup for Alephra

Alephra's AI runs on Microsoft Foundry (Azure OpenAI models), paid by Microsoft for Startups credits.
Gemini is not used. Voice speech-to-text and text-to-speech stay on Sarvam.

## What the credits cover
Startup credits cover models that **Azure sells and bills directly** ("Direct from Azure" in the Foundry catalog), which
includes all Azure OpenAI models. Models billed through Azure Marketplace (for example Claude) are **not** covered.
To confirm for your subscription, check **Cost Management → Cost analysis** after a few calls: the charges should be
drawn from the sponsorship credit.

## Deployments Alephra uses

| Job | Deployment | Effort | Why (numbers in [benchmarks.md](benchmarks.md)) |
|---|---|---|---|
| Chat | `gpt-6-luna` | `none` | First words in 0.7–2.3 s, every answer correct. Accurate without reasoning because out-of-range flags are decided at upload |
| Voice replies | `gpt-6-luna` | `none` | First sentence in 0.6–1.3 s, so speech can start right away |
| Report extraction | `gpt-5.6-sol` | `low` | Reads the PDF or photo itself in one streamed call: first rows in about 4–10 s, fully accurate in every run. `gpt-6-astra` was as accurate but slower |
| Embeddings | `text-embedding-3-large` | — | 1024 dimensions, to fit the existing Pinecone index. 0.3–0.7 s per question |

Not used: Azure Content Understanding OCR. Reading the file with sol was as accurate and faster than OCR plus a model.

All of these are **Global Standard** deployments with the deployment name equal to the model name. If a model ever shows
no quota, deploy a fallback (for luna: `gpt-5.4-mini`) and put its name in the matching `AZURE_DEPLOY_*` line.

Your other deployments (both `gpt-6-astra`s, the second `gpt-5.6-sol`, `gpt-4o`, `gpt-4o-mini`, `gpt-5.5`,
`gpt-image-2`) aren't used by Alephra. Global Standard deployments are billed per token, so idle ones cost nothing.

## Storage (uploaded report files)
1. Create a **Storage account** (Standard, LRS).
2. Add a container named `reports`, access level **Private**.
3. Copy the **connection string** (**Security + networking → Access keys**).

## Env vars (`.env.local`, never committed)

Each model gets its own endpoint and key, copied from that deployment's page in Foundry
(**Deployments → click the deployment → Endpoint / Target URI and Key**). The full Target URI is fine; the code
only uses the resource name in it. Models in the same resource just get the same key.

```bash
AZURE_REPORT_ENDPOINT=PASTE_ENDPOINT_HERE      # gpt-5.6-sol page (any deployment on the same resource works)
AZURE_REPORT_API_KEY=PASTE_KEY_HERE
AZURE_DEPLOY_REPORT=gpt-5.6-sol
AZURE_EFFORT_REPORT=low
AZURE_CHAT_ENDPOINT=PASTE_LUNA_ENDPOINT_HERE   # gpt-6-luna page (chat + voice replies)
AZURE_CHAT_API_KEY=PASTE_LUNA_KEY_HERE
AZURE_DEPLOY_CHAT=gpt-6-luna
AZURE_DEPLOY_VOICE=gpt-6-luna
AZURE_EFFORT_CHAT=none
AZURE_EFFORT_VOICE=none
AZURE_EMBED_ENDPOINT=PASTE_EMBEDDING_ENDPOINT_HERE   # text-embedding-3-large page
AZURE_EMBED_API_KEY=PASTE_EMBEDDING_KEY_HERE
AZURE_DEPLOY_EMBED=text-embedding-3-large
AZURE_STORAGE_CONNECTION_STRING=
AZURE_STORAGE_CONTAINER=reports
```

Rules: replace only the text after `=`, with no spaces or `<>`. Quotes are optional (`'...'` and `"..."` both load);
the storage connection string must be quoted because it contains `;` and `=`.

### Reasoning effort (`AZURE_EFFORT_*`)
How much the model thinks before answering: `none`, `low`, `medium`, `high`, `xhigh` or `max`. Higher is slower and
sometimes more accurate. luna and sol accept all six; astra starts at `low`. A value the model doesn't accept makes
Azure reject every request, so after changing one, run `npx tsx scripts/bench-models.ts`. It reports time and accuracy
for each job. To try a value for one run without editing the file:
`AZURE_EFFORT_REPORT=none BENCH_TAG=report-none npx tsx scripts/bench-models.ts`.

`SARVAM_API_KEY` (voice), `PINECONE_API_KEY`, `DATABASE_URL`, NextAuth and Google OAuth stay as they are.

## Sarvam (voice)
Sarvam has no permanent free tier. New accounts get one-time credits that don't expire (₹100 per Sarvam's docs; their
pricing page advertises ₹1,000). Text-to-speech is billed per character and speech-to-text per minute. When the credits
run out, voice stops working until you top up.
