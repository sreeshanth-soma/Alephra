# Medical Voice Agent - Production Integration Guide

## Quick Start: Confidence-Aware Prompts + Doctor Override

### 1. Use Confidence-Aware Prompts

```typescript
import { buildConfidenceAwarePrompt } from '@/lib/prompts/confidence-aware-prompt';
import { calculateConfidenceScore } from '@/lib/medical/confidence-scoring';

// Calculate confidence first
const confidence = calculateConfidenceScore(chunks, isMultiReport, true);

// Build prompt based on confidence level
const systemPrompt = buildConfidenceAwarePrompt(
  confidence.level,  // 'high' | 'moderate' | 'preliminary'
  reportContext.mode // 'single' | 'all'
);

// HARD BLOCK if preliminary
if (confidence.level === 'preliminary') {
  return "I'm unable to provide a reliable explanation because the available information is limited.";
}
```

### 2. Implement Doctor Override

```typescript
import { isDoctorReviewRequired, generateDoctorAlerts } from '@/lib/medical/doctor-override';

// Check if doctor review needed
const requiresReview = isDoctorReviewRequired(
  hospitalConfig,
  confidence.level,
  alerts.length > 0
);

if (requiresReview) {
  // Store response for doctor review
  await storeForDoctorReview({
    ai_response: response,
    confidence,
    reports_used,
    urgency,
    patient_question: query,
    alerts
  });
  
  // Show pending message to patient
  return "Your question is under review by your healthcare provider.";
}
```

## Hospital Override Modes

### Mode A: Auto + Audit (Default)
- AI answers immediately
- Doctor can review later
- All actions logged
- **Use for:** Low-risk explanations, education

### Mode B: Review Before Release
- AI drafts response
- Doctor must approve
- Patient sees "Under review"
- **Use for:** Oncology, Pediatrics, High-liability

### Mode C: Doctor-Only
- AI never responds directly
- AI generates internal notes
- **Use for:** ICU, Emergency, Legal-sensitive

## Configuration Examples

```typescript
// General clinic
const config: HospitalOverrideConfig = {
  mode: 'auto_audit',
  auto_approve_confidence_threshold: 'moderate',
  alert_conditions: {
    preliminary_confidence: true,
    emergency_classification: true,
    conflicting_reports: true
  }
};

// Oncology department
const config: HospitalOverrideConfig = {
  mode: 'review_before_release',
  mandatory_review_departments: ['oncology'],
  alert_conditions: {
    preliminary_confidence: true,
    emergency_classification: true,
    conflicting_reports: true
  }
};
```

## Doctor Review Interface

Each AI response shows:
- ✅ AI Summary
- ✅ Confidence level
- ✅ Reports used
- ✅ Urgency classification
- ✅ Alert flags

Doctor Actions:
- ✅ Approve as-is
- ✏️ Edit response
- 🚫 Suppress response
- 🏷 Add internal note

## Critical Safety Rules

1. **Preliminary confidence = HARD BLOCK**
   - Never let LLM "try anyway"
   - Always request more information

2. **Doctor suppression = Final**
   - Patient sees: "Your doctor will discuss this with you directly."
   - Never show AI text afterward

3. **All overrides logged**
   - Audit trail for every decision
   - Legal protection

## Integration Checklist

- [ ] Replace old prompts with `buildConfidenceAwarePrompt()`
- [ ] Add hospital config to database
- [ ] Implement doctor review UI
- [ ] Add override logging
- [ ] Test all three modes
- [ ] Set up doctor alerts

## Files Created

1. `lib/prompts/confidence-aware-prompt.ts` - Confidence-based prompts
2. `lib/medical/doctor-override.ts` - Override system
3. Updated `lib/medical/voice-agent.ts` - Integration

## Why This Works

✅ Confidence controls LLM behavior  
✅ Doctors retain authority  
✅ Hospitals get auditability  
✅ Legal risk minimized  
✅ Scales from clinics → enterprises
