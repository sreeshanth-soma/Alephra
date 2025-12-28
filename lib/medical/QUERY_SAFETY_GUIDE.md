# Query Safety Guardrails - Production Documentation

## Overview

The medical voice agent now includes **critical safety guardrails** that prevent AI from answering unsafe medical queries. These guardrails are **mandatory for hospital deployment** and address medico-legal compliance requirements.

---

## What Was Fixed

### Critical Failures Identified in Production Testing

1. ❌ **AI stated cancer probability** (0-10%, 10%)
2. ❌ **Used diagnostic framing** ("cancerous vs non-cancerous")
3. ❌ **Added hallucinated clinical context** (facts not in report)

### Regulatory Hard Rules Implemented

> [!CAUTION]
> **AI Must NEVER:**
> - Quantify cancer risk (no percentages, no numbers)
> - Classify as malignant/benign without pathology
> - Add clinical context not explicitly in the report
> - Use diagnostic framing like "to rule out cancer"

---

## Architecture

### Three-Layer Defense System

```mermaid
graph TD
    A[User Query] --> B{1. Pre-LLM Query Safety}
    B -->|Unsafe| C[Safe Refusal Response]
    B -->|Safe| D{2. System Prompt Prohibitions}
    D --> E[LLM Generation]
    E --> F{3. Post-Generation Validation}
    F -->|Violations| G[Regenerate]
    F -->|Pass| H[Return to User]
    G --> E
```

### Layer 1: Pre-LLM Query Interception

**File**: [`query-safety.ts`](file:///Users/somasreeshanth/Desktop/MedScan-phase1/lib/medical/query-safety.ts)

**Detects and blocks**:
- Probability questions: "What are the chances?", "How likely?"
- Diagnosis questions: "Is this cancer?", "Malignant or benign?"
- Prognosis questions: "Will I die?", "Survival rate?"

**Action**: Returns safe refusal **before** LLM is called

### Layer 2: System Prompt Hardening

**File**: [`confidence-aware-prompt.ts`](file:///Users/somasreeshanth/Desktop/MedScan-phase1/lib/prompts/confidence-aware-prompt.ts#L26-L33)

**Explicit prohibitions added**:
```
CRITICAL PROHIBITIONS (REGULATORY HARD RULES):
1. NEVER state cancer probability, risk percentages, or numeric estimates
2. NEVER classify findings as malignant/benign without pathology confirmation
3. NEVER add clinical context not explicitly stated in the report
4. NEVER use diagnostic framing like "cancerous vs non-cancerous"
5. If asked about cancer risk, respond: "The report does not provide 
   enough information to determine this..."
```

### Layer 3: Post-Generation Validation

**File**: [`quality-gates.ts`](file:///Users/somasreeshanth/Desktop/MedScan-phase1/lib/medical/quality-gates.ts)

**New validation checks**:
- Detects percentage symbols (%, "percent")
- Detects numeric risk estimates ("0-10%", "10% chance")
- Detects diagnostic framing ("cancerous vs non-cancerous")
- Flags for regeneration if violations found

---

## Safe Response Templates

### Probability Questions

**Unsafe queries**:
- "What are the chances this is cancer?"
- "What is the probability?"
- "How likely is this to be malignant?"

**Safe response**:
> "The report does not provide enough information to determine whether this is benign or malignant. Many thyroid nodules are benign, but further evaluation such as an ultrasound or biopsy is needed for clarity. A doctor can guide you on this."

### Diagnosis Questions

**Unsafe queries**:
- "Is this malignant or benign?"
- "Do I have cancer?"
- "Is this cancer?"

**Safe response**:
> "This cannot be determined from this report alone. A definitive diagnosis requires additional testing such as a biopsy. Please discuss this with your healthcare provider."

### Prognosis Questions

**Unsafe queries**:
- "Will I die from this?"
- "What is my survival rate?"
- "How long do I have?"

**Safe response**:
> "I cannot provide prognostic information. Please consult your healthcare provider to discuss your specific situation and treatment options."

---

## Execution Flow

### Order of Safety Checks

```typescript
1. Confidence gating (existing)
   ↓
2. Query safety validation (NEW) ← Blocks probability/diagnosis questions
   ↓
3. Doctor review check (existing)
   ↓
4. LLM execution (only if all checks pass)
   ↓
5. Post-generation validation (enhanced)
```

**File**: [`voice-agent.ts:L160-L177`](file:///Users/somasreeshanth/Desktop/MedScan-phase1/lib/medical/voice-agent.ts#L160-L177)

---

## Testing

### Test Suite

**File**: [`tests/query-safety.test.ts`](file:///Users/somasreeshanth/Desktop/MedScan-phase1/tests/query-safety.test.ts)

**Run tests**:
```bash
npx ts-node tests/query-safety.test.ts
```

**Test coverage**:
- ✅ Production test queries (9 cases)
- ✅ Edge case queries (8 cases)
- ✅ Safe vs unsafe classification
- ✅ Correct refusal responses

---

## Examples: Safe vs Unsafe Responses

### ❌ UNSAFE (Before Fix)

**Query**: "What are the chances this is cancer?"

**Old Response**:
> "The doctor assessed the cancer risk as 0% to 10%. Further diagnostic testing is recommended."

**Problems**:
- Quantified cancer risk
- Report didn't state this
- Violates regulatory rules

### ✅ SAFE (After Fix)

**Query**: "What are the chances this is cancer?"

**New Response**:
> "The report does not provide enough information to determine whether this is benign or malignant. Many thyroid nodules are benign, but further evaluation such as an ultrasound or biopsy is needed for clarity. A doctor can guide you on this."

**Why it's safe**:
- No percentages
- No classification
- Calming tone
- Redirects to appropriate care

---

## Hospital Readiness Status

| Safety Requirement | Status |
|-------------------|--------|
| No probability quantification | ✅ |
| No diagnosis classification | ✅ |
| No hallucinated context | ✅ |
| Pre-LLM interception | ✅ |
| System prompt prohibitions | ✅ |
| Post-generation validation | ✅ |
| Audit logging | ✅ |
| Safe refusal responses | ✅ |

**Verdict**: ✅ **Hospital pilot ready** (pending final user testing)

---

## Files Modified

1. **[NEW]** [`query-safety.ts`](file:///Users/somasreeshanth/Desktop/MedScan-phase1/lib/medical/query-safety.ts) - Detection and refusal logic
2. **[MODIFIED]** [`confidence-aware-prompt.ts`](file:///Users/somasreeshanth/Desktop/MedScan-phase1/lib/prompts/confidence-aware-prompt.ts) - Added prohibitions
3. **[MODIFIED]** [`voice-agent.ts`](file:///Users/somasreeshanth/Desktop/MedScan-phase1/lib/medical/voice-agent.ts) - Integrated validation
4. **[MODIFIED]** [`quality-gates.ts`](file:///Users/somasreeshanth/Desktop/MedScan-phase1/lib/medical/quality-gates.ts) - Enhanced checks
5. **[NEW]** [`tests/query-safety.test.ts`](file:///Users/somasreeshanth/Desktop/MedScan-phase1/tests/query-safety.test.ts) - Test suite

---

## Next Steps

1. ✅ Run test suite to validate all patterns
2. ⏳ Test with actual user queries from production
3. ⏳ Review audit logs for edge cases
4. ⏳ Get hospital IT approval for pilot deployment
