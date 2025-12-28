# Medical Voice Agent - Implementation Guide

## Quick Start

The medical voice agent system is now ready for integration. Here's how to use it:

### 1. Basic Usage

```typescript
import { processVoiceAgentRequest } from '@/lib/medical/voice-agent';
import type { VoiceAgentRequest } from '@/lib/medical/voice-agent';

// Your LLM function (OpenAI, Anthropic, etc.)
async function callLLM(prompt: string, context: string): Promise<string> {
  // Call your LLM API here
  const response = await openai.chat.completions.create({
    model: "gpt-4",
    messages: [
      { role: "system", content: prompt },
      { role: "user", content: context }
    ]
  });
  return response.choices[0].message.content;
}

// Process voice agent request
const request: VoiceAgentRequest = {
  query: "What does my thyroid report mean?",
  reportContext: {
    mode: 'single',
    selected_report_id: 'report_123',
    patient_id: 'patient_456'
  },
  retrievedChunks: chunks, // From your RAG system
  config: {
    voiceOptimized: true,
    enforceQualityGates: true
  }
};

const response = await processVoiceAgentRequest(request, callLLM);
console.log(response.response); // Hospital-grade response
```

### 2. Quality Validation

All responses are automatically validated:

```typescript
if (response.qualityPassed) {
  // Send to user
  sendToUser(response.response);
} else {
  // Log for review
  console.error('Quality gates failed:', response.validation);
}
```

### 3. Report Chunking

```typescript
import { chunkMedicalReport } from '@/lib/medical/chunking';

const chunks = chunkMedicalReport(reportText, metadata);
// Chunks are organized by clinical sections
```

## Key Components

### 1. System Prompt (`lib/prompts/medical-system-prompt.ts`)
- Medical safety guardrails
- Response structure requirements
- Prohibited language patterns

### 2. Response Template (`lib/medical/response-template.ts`)
- 7-part structured responses
- Voice optimization
- Example generators

### 3. Quality Gates (`lib/medical/quality-gates.ts`)
- 9 automated validation checks
- Retry logic
- Validation reporting

### 4. Medical Chunking (`lib/medical/chunking.ts`)
- Section-based chunking
- Lab value extraction
- Relevance scoring

### 5. Report Metadata (`lib/types/report-metadata.ts`)
- Structured metadata
- Single/multi-report support
- Validation helpers

## Integration Checklist

- [ ] Update your RAG system to use medical-aware chunking
- [ ] Add report metadata to your database schema
- [ ] Integrate quality validation gates
- [ ] Update voice agent API to use new system prompt
- [ ] Test with real medical reports
- [ ] Get medical professional review

## Safety Features

✅ Never provides diagnosis
✅ Never estimates cancer probability  
✅ Never recommends medication dosage
✅ Always includes medical disclaimer
✅ Classifies urgency appropriately
✅ Interprets instead of repeating

## Next Steps

1. **Test with your existing reports** - Run through your current voice agent flow
2. **Adjust prompts if needed** - Customize for your specific use cases
3. **Add monitoring** - Track quality gate failures
4. **Get medical review** - Have a doctor validate responses

## Example Response

**Input:** "What recommendation would you give me based upon the report?"

**Output:**
```
Based on the selected report hand.png, the findings describe a solid, 
firm thyroid nodule in the right lobe measuring approximately 2 cm.

Thyroid nodules are common and most are benign. However, because this 
nodule is firm and of this size, further evaluation is recommended to 
better understand its nature.

Recommended next steps include:
• A thyroid ultrasound to assess the nodule's features
• A fine-needle aspiration biopsy if advised by your doctor
• Consultation with an endocrinologist or ENT specialist

This situation is not an emergency, but it should be evaluated in the 
near future.

This information supports understanding but does not replace 
professional medical advice.

I can help explain the tests, possible outcomes, or assist you in 
preparing questions for your doctor.
```

## Support

For questions or issues, refer to the implementation plan in the artifacts directory.
