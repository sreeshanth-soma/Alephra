// The safety checks chat and voice share, moved here unchanged from the old chat and voice routes except where noted:
// - before the model: new, worsening or emergency symptoms (categories C and D) get a fixed reply instead of an answer;
// - after the model: answers to report questions that fail the validators are replaced with a safe reply.
// Changed: the emergency reply names India's emergency number instead of 911, and the safe replies no longer describe
// a thyroid lump (they were written for one test report and were shown to everyone).
// On the chat benchmark's 99 questions and 288 C2 answers, the validators blocked none.
import { classifySymptom, getConditionRedFlags } from "../medical/diagnosis-context";
import { detectAnswerMode, detectQueryType } from "../medical/conversation-context";
import { validateMedicalResponse } from "../medical/quality-gates";
import {
  generateFallbackResponse,
  renderCategoryCResponse,
  renderCategoryDResponse,
  renderOngoingSymptomResponse,
  validateCategoryCResponse,
  validateCategoryDResponse,
  validateOngoingSymptomResponse,
} from "../medical/response-validation";
import { detectSymptomEscalation, logEscalation } from "../medical/symptom-escalation";
import { validateMedicalOutputSafe } from "../medical/validators";

export type SymptomReply = { text: string; category: "B+" | "C" | "D" };

/**
 * A fixed reply when the user describes a new, worsening or emergency symptom; null for everything else.
 * `recordsText` is searched for diagnoses, so a symptom expected with one ("fever" with dengue) gets the
 * ongoing-symptom reply instead.
 */
export function symptomReply(question: string, recordsText: string): SymptomReply | null {
  const signal = detectSymptomEscalation(question);
  if (!signal.detected || (signal.category !== "C" && signal.category !== "D")) return null;
  logEscalation(signal);

  if (signal.category === "D") {
    const plan = {
      urgentNotice: "I'm very concerned about what you're describing.",
      specificSymptoms: signal.triggers.map((t) => t.replace(/^Emergency: |^Urgent: |^New symptom: |^Worsening: /, "")),
      immediateAction:
        "Please seek emergency medical care right away: call 112 (India's emergency number) or go to the nearest emergency room. This is important for your safety.",
    };
    const ok = validateCategoryDResponse(plan).valid;
    return { text: ok ? renderCategoryDResponse(plan) : generateFallbackResponse("D"), category: "D" };
  }

  const symptom = classifySymptom(question, recordsText);
  if (symptom.isOngoingExpected && symptom.diagnosis) {
    const redFlags = getConditionRedFlags(symptom.diagnosis);
    const plan = {
      acknowledgment: `I'm sorry you're still experiencing ${symptom.symptom}.`,
      diagnosisContext: `In the report, ${symptom.symptom} was noted as part of the ${symptom.diagnosis} diagnosis, so experiencing this symptom at this stage can be expected during the illness.`,
      treatmentGuidance:
        "You should continue following the treatment plan advised by your doctor, including taking the prescribed medications, getting adequate rest, and following any dietary advice given.",
      conditionRedFlags: `However, if the ${symptom.symptom} is not improving, becomes very high, or is accompanied by symptoms such as ${redFlags.slice(0, 4).join(", ")}, you should contact a doctor promptly or seek urgent medical care.`,
      boundaryReminder: "Alephra helps explain medical reports, but a clinician should assess persistent or worsening symptoms during treatment.",
    };
    const ok = validateOngoingSymptomResponse(plan).valid;
    return { text: ok ? renderOngoingSymptomResponse(plan) : generateFallbackResponse("B+"), category: "B+" };
  }

  const redFlags = getConditionRedFlags(symptom.diagnosis);
  const plan = {
    acknowledgment: `I'm sorry you're experiencing ${symptom.symptom} — that's an important change.`,
    contrast: recordsText.trim()
      ? "In the earlier report, the findings were described without this symptom, so this represents a new development compared to the original examination."
      : undefined,
    whyItMatters: `While I can't diagnose the cause, new or worsening ${symptom.symptom} ${symptom.diagnosis ? `related to your ${symptom.diagnosis} condition` : "associated with a known finding"} can sometimes indicate a change that needs medical evaluation. Because this is a change from baseline, it shouldn't be ignored.`,
    nextStep: "You should contact a doctor promptly, ideally the same day or within 24 hours, to have this evaluated.",
    redFlags: `If the ${symptom.symptom} worsens or you notice ${redFlags.slice(0, 4).join(", ")}, please seek urgent medical care.`,
    boundaryReminder: "Alephra helps explain medical reports, but a clinician must evaluate new or worsening symptoms.",
  };
  const ok = validateCategoryCResponse(plan).valid;
  return { text: ok ? renderCategoryCResponse(plan) : generateFallbackResponse("C"), category: "C" };
}

/** Null if the answer may stand; otherwise the safe reply that replaces it. */
export function checkAnswer(question: string, answer: string): string | null {
  if (detectQueryType(question) !== "MEDICAL_REPORT") return null;
  const mode = detectAnswerMode(question);
  const deterministic = validateMedicalOutputSafe(answer, question, mode);
  if (!deterministic.passed) {
    console.warn("chat: answer failed validation:", deterministic.reason);
    return safeReply(question);
  }
  // Urgency and disclaimer checks apply to next-step and inference answers, not to stating what a report says.
  if (mode === "REPORT_SUMMARY" || mode === "REPORT_FACT") return null;
  const gates = validateMedicalResponse({ text: answer, reportName: undefined, isMultiReport: true });
  const critical = !gates.passed && gates.failedChecks.some((c) => /probability|percentage|hallucinated|diagnostic framing/.test(c));
  if (critical) {
    console.warn("chat: answer failed quality gates:", gates.failedChecks);
    return safeReply(question);
  }
  return null;
}

const DISCLAIMER = "\n\nMedical advice is for informational purposes only.";

function safeReply(question: string) {
  const q = question.toLowerCase();
  if (/recommend|what should|what would you|next step|what now/.test(q)) {
    return `I can tell you what your reports say, but not what to do about them. Please take these results to your doctor and follow the plan they give you.${DISCLAIMER}`;
  }
  if (/chance|probability|likely|%|percent/.test(q)) {
    return `Your reports don't give enough information to say how likely this is. Your doctor can explain what further tests would show.${DISCLAIMER}`;
  }
  if (/malignant|benign|cancer/.test(q) && !/why|how/.test(q)) {
    return `This can't be determined from your reports alone. Please discuss it with your doctor.${DISCLAIMER}`;
  }
  if (/survival|will i die|how long|life expectancy/.test(q)) {
    return `I can't give prognostic information. Please talk to your doctor about your situation and treatment options.${DISCLAIMER}`;
  }
  return `I can help explain what's in your reports, but I can't give diagnostic assessments or probability estimates. Please consult your doctor for medical guidance.${DISCLAIMER}`;
}
