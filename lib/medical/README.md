# Medical safety checks

Rule-based checks (no model calls) that chat and voice run around the model. They are used only through
`lib/ai/chat-safety.ts`, which `/api/chat` and `/api/voice/respond` call.

**Before the model runs** (`symptomReply`): a question that reports a new or worsening symptom gets a fixed reply
instead of an answer from the records.
- `symptom-escalation.ts`: finds emergency and urgent symptoms (category D and C). Leaving hospital ("discharged
  from hospital", "discharge summary") is not the symptom "discharge".
- `diagnosis-context.ts`: for urgent symptoms, whether a diagnosis in the records expects it (fever with dengue gets
  the "still unwell" reply instead), and the red flags to name.
- `response-validation.ts`: the fixed replies for each category, and the fallback reply.

**After the model answers** (`checkAnswer`, report questions only): if the answer fails, a general safe reply
replaces it.
- `conversation-context.ts`: what kind of question it is (report question or not, and how it should be answered).
- `validators.ts`: no cancer probabilities, no meaning read into unexplained symbols, no lifestyle advice or advice
  beyond the report that wasn't asked for, and next-step questions answered rather than refused.
- `quality-gates.ts`: for explanations and next steps (not summaries or single facts), replaces answers that give
  probabilities, invent findings or frame a diagnosis.

Measured on the chat benchmark (2026-12-12, `docs/benchmarks.md`): the validators blocked none of 288 answers, and
the symptom check sent 2 of 99 questions the fixed reply wrongly, both about leaving hospital; fixed since.
