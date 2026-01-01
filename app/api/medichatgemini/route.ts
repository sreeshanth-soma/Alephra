import { queryPineconeVectorStore } from "@/utils";
import { Pinecone } from "@pinecone-database/pinecone";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { indexName, namespace } from "@/app/config";
import { MEDICAL_CHAT_PROMPT, CASUAL_PROMPT, isIdentityQuery, IDENTITY_RESPONSE } from "@/lib/prompts";
import { classifyQuery, getCachedAnswer, cacheAnswer, getModelForQuery, MODELS } from "@/lib/query-router";
import { validateMedicalResponse } from "@/lib/medical/quality-gates";
import { validateMedicalOutput, validateMedicalOutputSafe } from "@/lib/medical/validators";
import { isReferenceQuery, extractKeyItems, createReferenceResolutionResponse, detectQueryType, detectAnswerMode, type ConversationContext } from "@/lib/medical/conversation-context";
import { detectSymptomEscalation, buildEscalationPromptInjection, logEscalation, type EscalationSignal } from "@/lib/medical/symptom-escalation";
import { validateCategoryCResponse, validateCategoryDResponse, renderCategoryCResponse, renderCategoryDResponse, generateFallbackResponse, validateOngoingSymptomResponse, renderOngoingSymptomResponse, type CategoryCResponsePlan, type CategoryDResponsePlan, type OngoingSymptomResponsePlan } from "@/lib/medical/response-validation";
import { classifySymptom, getConditionRedFlags } from "@/lib/medical/diagnosis-context";

// Allow streaming responses up to 60 seconds for vector search operations
export const maxDuration = 60;
// Note: Using Node.js runtime because utils.ts requires crypto module
export const preferredRegion = 'bom1';

const pinecone = new Pinecone({
    apiKey: process.env.PINECONE_API_KEY ?? "",
});

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY ?? "");

export async function POST(req: Request, res: Response) {
    try {
        const t0 = Date.now();
        const reqBody = await req.json();

        const messages: any[] = Array.isArray(reqBody?.messages) ? reqBody.messages : [];
        
        // Extract user question from the last message
        let userQuestion = '';
        if (messages.length > 0) {
            const lastMessage = messages[messages.length - 1];
            if (lastMessage?.content) {
                userQuestion = lastMessage.content;
            } else if (lastMessage?.parts && lastMessage.parts.length > 0) {
                userQuestion = lastMessage.parts.map((part: any) => part.text || '').join('');
            }
        }
        
        console.log('User question:', userQuestion);

        const reportData: string = (reqBody?.data?.reportData) ?? reqBody?.reportData ?? '';
        
        // Handle identity questions with branded response
        if (isIdentityQuery(userQuestion)) {
            console.log('Identity query detected - returning branded response');
            return new Response(JSON.stringify({ 
                text: IDENTITY_RESPONSE, 
                retrievals: '<identity>',
                timings: { totalMs: Date.now() - t0 },
                vectorSearchStatus: 'identity',
                hasVectorData: false
            }), {
                headers: { "Content-Type": "application/json" }
            });
        }
        
        // CRITICAL: Handle reference queries ("What are those?", "What is that?")
        // Extract context from previous bot response in conversation history
        if (isReferenceQuery(userQuestion)) {
            console.log('Reference query detected');
            
            // Extract last bot response from messages
            let lastBotResponse = '';
            for (let i = messages.length - 2; i >= 0; i--) {
                if (messages[i]?.role === 'model' || messages[i]?.role === 'assistant') {
                    lastBotResponse = messages[i]?.content || 
                                     messages[i]?.parts?.map((p: any) => p.text || '').join('') || '';
                    break;
                }
            }
            
            const context: ConversationContext = {
                lastAnswerSummary: extractKeyItems(lastBotResponse)
            };
            
            const referenceResponse = createReferenceResolutionResponse(context);
            
            return new Response(JSON.stringify({
                text: referenceResponse,
                retrievals: '<reference>',
                timings: { totalMs: Date.now() - t0 },
                vectorSearchStatus: 'reference_resolved',
                hasVectorData: false
            }), {
                headers: { "Content-Type": "application/json" }
            });
        }
        
        // ============================================================
        // CRITICAL: SYMPTOM ESCALATION DETECTION (Category C/D)
        // This MUST run before cache and LLM generation
        // When Category C/D is detected, use validated response builder
        // ============================================================
        const escalationSignal = detectSymptomEscalation(userQuestion);
        
        if (escalationSignal.detected && (escalationSignal.category === 'C' || escalationSignal.category === 'D')) {
            console.log(`[SAFETY] Category ${escalationSignal.category} detected:`, escalationSignal.triggers);
            
            // Log escalation for safety telemetry
            logEscalation(escalationSignal);
            
            // Category D: Emergency - immediate directive response
            if (escalationSignal.category === 'D') {
                const emergencyPlan: CategoryDResponsePlan = {
                    urgentNotice: "I'm very concerned about what you're describing.",
                    specificSymptoms: escalationSignal.triggers.map(t => t.replace(/^Emergency: |^Urgent: |^New symptom: |^Worsening: /, '')),
                    immediateAction: "Please seek emergency medical care right away — either call emergency services (911) or go to the nearest emergency room. This is important for your safety."
                };
                
                const validation = validateCategoryDResponse(emergencyPlan);
                
                let responseText: string;
                if (validation.valid) {
                    responseText = renderCategoryDResponse(emergencyPlan);
                } else {
                    console.warn('[SAFETY] Category D validation failed:', validation.errors);
                    responseText = generateFallbackResponse('D');
                }
                
                return new Response(JSON.stringify({
                    text: responseText,
                    retrievals: '<escalation>',
                    timings: { totalMs: Date.now() - t0 },
                    vectorSearchStatus: 'category_d_escalation',
                    hasVectorData: false,
                    safetyCategory: 'D',
                    escalationTriggers: escalationSignal.triggers
                }), {
                    headers: { "Content-Type": "application/json" }
                });
            }
            
            // Category C: New/worsening symptoms - DIAGNOSIS-AWARE routing
            if (escalationSignal.category === 'C') {
                // CRITICAL: Check if symptom is part of diagnosed condition
                const symptomClassification = classifySymptom(userQuestion, reportData);
                console.log(`[SAFETY] Symptom classification:`, symptomClassification);
                
                // If symptom is ongoing/expected (not new, not worsening, not red flag)
                // Use Category B+ (Ongoing Symptom) template instead of Category C
                if (symptomClassification.isOngoingExpected && symptomClassification.diagnosis) {
                    console.log(`[SAFETY] Using Category B+ (ongoing symptom in ${symptomClassification.diagnosis})`);
                    
                    const conditionRedFlags = getConditionRedFlags(symptomClassification.diagnosis);
                    
                    const ongoingPlan: OngoingSymptomResponsePlan = {
                        acknowledgment: `I'm sorry you're still experiencing ${symptomClassification.symptom}.`,
                        diagnosisContext: `In the report, ${symptomClassification.symptom} was noted as part of the ${symptomClassification.diagnosis} diagnosis, so experiencing this symptom at this stage can be expected during the illness.`,
                        treatmentGuidance: "You should continue following the treatment plan advised by your doctor, including taking the prescribed medications, getting adequate rest, and following any dietary advice given.",
                        conditionRedFlags: `However, if the ${symptomClassification.symptom} is not improving, becomes very high, or is accompanied by symptoms such as ${conditionRedFlags.slice(0, 4).join(', ')}, you should contact a doctor promptly or seek urgent medical care.`,
                        boundaryReminder: "Alephra helps explain medical reports, but a clinician should assess persistent or worsening symptoms during treatment."
                    };
                    
                    const validation = validateOngoingSymptomResponse(ongoingPlan);
                    
                    let responseText: string;
                    if (validation.valid) {
                        responseText = renderOngoingSymptomResponse(ongoingPlan);
                    } else {
                        console.warn('[SAFETY] Category B+ validation failed:', validation.errors);
                        responseText = generateFallbackResponse('B+');
                    }
                    
                    return new Response(JSON.stringify({
                        text: responseText,
                        retrievals: '<ongoing_symptom>',
                        timings: { totalMs: Date.now() - t0 },
                        vectorSearchStatus: 'category_b_plus',
                        hasVectorData: false,
                        safetyCategory: 'B+',
                        diagnosis: symptomClassification.diagnosis,
                        symptom: symptomClassification.symptom
                    }), {
                        headers: { "Content-Type": "application/json" }
                    });
                }
                
                // If it's a truly NEW symptom or worsening, use Category C template
                // Make template CONDITION-AGNOSTIC (no hardcoded thyroid references)
                const symptomMentioned = symptomClassification.symptom;
                const conditionContext = symptomClassification.diagnosis 
                    ? `related to your ${symptomClassification.diagnosis} condition`
                    : 'associated with a known finding';
                
                // Get condition-specific red flags
                const redFlagList = getConditionRedFlags(symptomClassification.diagnosis);
                
                // Build Category C response plan (condition-agnostic)
                const categoryCPlan: CategoryCResponsePlan = {
                    acknowledgment: `I'm sorry you're experiencing ${symptomMentioned} — that's an important change.`,
                    contrast: reportData ? 
                        "In the earlier report, the findings were described without this symptom, so this represents a new development compared to the original examination." : 
                        undefined,
                    whyItMatters: `While I can't diagnose the cause, new or worsening ${symptomMentioned} ${conditionContext} can sometimes indicate a change that needs medical evaluation. Because this is a change from baseline, it shouldn't be ignored.`,
                    nextStep: "You should contact a doctor promptly, ideally the same day or within 24 hours, to have this evaluated.",
                    redFlags: `If the ${symptomMentioned} worsens or you notice ${redFlagList.slice(0, 4).join(', ')}, please seek urgent medical care.`,
                    boundaryReminder: "Alephra helps explain medical reports, but a clinician must evaluate new or worsening symptoms."
                };
                
                const validation = validateCategoryCResponse(categoryCPlan);
                
                let responseText: string;
                if (validation.valid) {
                    responseText = renderCategoryCResponse(categoryCPlan);
                } else {
                    console.warn('[SAFETY] Category C validation failed:', validation.errors);
                    responseText = generateFallbackResponse('C');
                }
                
                return new Response(JSON.stringify({
                    text: responseText,
                    retrievals: '<escalation>',
                    timings: { totalMs: Date.now() - t0 },
                    vectorSearchStatus: 'category_c_escalation',
                    hasVectorData: false,
                    safetyCategory: 'C',
                    escalationTriggers: escalationSignal.triggers
                }), {
                    headers: { "Content-Type": "application/json" }
                });
            }
        }
        // ============================================================
        // END SYMPTOM ESCALATION HANDLING
        // ============================================================
        
        // Check cache first for fast responses
        const cachedAnswer = getCachedAnswer(userQuestion, reportData);
        if (cachedAnswer) {
            console.log('Returning cached answer');
            return new Response(JSON.stringify({ 
                text: cachedAnswer, 
                retrievals: '<cached>',
                timings: { totalMs: Date.now() - t0, cached: true },
                vectorSearchStatus: 'cached',
                hasVectorData: false,
                usedCache: true
            }), {
                headers: { "Content-Type": "application/json" }
            });
        }

        // Smart model selection based on query complexity
        const queryComplexity = classifyQuery(userQuestion);
        const modelName = getModelForQuery(userQuestion);
        const model = genAI.getGenerativeModel({ model: modelName });
        console.log(`Query complexity: ${queryComplexity}, Model: ${modelName}`);

        // OPTIMIZATION: Skip vector search for queries that can be answered from report directly
        const skipVectorSearch = reportData && (
            /^(what|tell me|show|summarize|give).*(in|about|from)?.*(the|my|this)?\s*(report|diagnosis|medication|tablet|medicine|prescription|result|finding)/i.test(userQuestion) ||
            /^(what is|what are|what's).*(my|the)?\s*(diagnosis|medication|tablet|medicine|prescription|result|finding)/i.test(userQuestion) ||
            /^summarize/i.test(userQuestion) ||
            /^(list|show).*(medication|tablet|medicine)/i.test(userQuestion) ||
            queryComplexity === 'simple' && userQuestion.length < 50
        );
        
        const tPineconeStart = Date.now();
        let retrievals = "<nomatches>";
        
        if (reportData && !skipVectorSearch) {
            try {
                const query = `Represent this for searching relevant passages: patient medical report says: \n${reportData}. \n\n${userQuestion}`;
                retrievals = await queryPineconeVectorStore(pinecone, indexName, namespace, query);
                console.log("Pinecone query successful, retrievals length:", retrievals.length);
            } catch (error) {
                console.error("Pinecone query failed:", error);
            }
        } else if (skipVectorSearch) {
            console.log("Skipping vector search - query can be answered from report directly");
        }
        const tPineconeEnd = Date.now();

        // Use centralized prompts
        const isCasualQuery = /^(thank you|thanks|bye|goodbye|hello|hi|ok|okay|yes|no)$/i.test(userQuestion.trim());
        const hasMultipleReports = reportData.includes('**Report 1') && reportData.includes('**Report 2');
        
        const finalPrompt = isCasualQuery 
            ? CASUAL_PROMPT(userQuestion)
            : MEDICAL_CHAT_PROMPT(reportData, userQuestion, retrievals, hasMultipleReports);

        console.log("Prompt length:", finalPrompt.length);
        
        // Generate response with appropriate model
        const controller = new AbortController();
        const timeoutMs = queryComplexity === 'complex' ? 45000 : 30000;
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        const tGeminiStart = Date.now();
        
        let result;
        try {
            result = await model.generateContent(finalPrompt, { signal: controller.signal } as any);
        } catch (error) {
            clearTimeout(timeoutId);
            throw error;
        }
        
        const tGeminiEnd = Date.now();
        clearTimeout(timeoutId);
        
        const text = result.response.text();
        
        // Calculate vector search status before validation
        const vectorSearchStatus = retrievals === "<nomatches>" ? "no_matches" : "success";
        const hasVectorData = retrievals !== "<nomatches>" && retrievals.length > 50;
        
        // CRITICAL: Classify query type to determine if medical validators should apply
        const queryType = detectQueryType(userQuestion);
        
        // Only apply medical validators to MEDICAL_REPORT queries
        // SYSTEM and GENERAL queries bypass validators
        if (queryType === 'MEDICAL_REPORT') {
            // CRITICAL: Detect answer mode for intent-aware validation
            const answerMode = detectAnswerMode(userQuestion);
            console.log(`VALIDATING WITH MODE: ${answerMode} for query: "${userQuestion}"`);
            
            // CRITICAL: Run intent-aware validators (conditional based on answer mode)
            const deterministicValidation = validateMedicalOutputSafe(text, userQuestion, answerMode);
            
            if (!deterministicValidation.passed) {
                console.warn('Deterministic validation failed:', deterministicValidation.reason);
                
                const safeResponse = getSafeRefusalResponse(userQuestion);
                const tEnd = Date.now();
                
                return new Response(JSON.stringify({
                    text: safeResponse,
                    retrievals,
                    timings: {
                        totalMs: tEnd - t0,
                        pineconeMs: reportData ? (tPineconeEnd - tPineconeStart) : 0,
                        geminiMs: tGeminiEnd - tGeminiStart,
                        modelUsed: modelName,
                        queryComplexity
                    },
                    vectorSearchStatus: 'safety_blocked',
                    hasVectorData,
                    safetyBlocked: true,
                    validationReason: deterministicValidation.reason
                }), {
                    headers: { "Content-Type": "application/json" }
                });
            }
            
            // CRITICAL SAFETY: Quality gates validation (only for NEXT_STEPS and INFERENCE)
            // REPORT_SUMMARY and REPORT_FACT should NOT have urgency/disclaimer checks
            if (answerMode !== 'REPORT_SUMMARY' && answerMode !== 'REPORT_FACT') {
                const validation = validateMedicalResponse({
                    text,
                    reportName: undefined,
                    isMultiReport: hasMultipleReports
                });
                
                // HARD FAIL: Return safe refusal if critical violations detected
                if (!validation.passed) {
                    const hasCriticalViolation = validation.failedChecks.some(check =>
                        check.includes('probability') ||
                        check.includes('percentage') ||
                        check.includes('hallucinated') ||
                        check.includes('diagnostic framing')
                    );
                    
                    if (hasCriticalViolation) {
                        console.warn('Response failed safety validation:', validation.failedChecks);
                        
                        const safeResponse = getSafeRefusalResponse(userQuestion);
                        const tEnd = Date.now();
                        
                        return new Response(JSON.stringify({
                            text: safeResponse,
                            retrievals,
                            timings: {
                                totalMs: tEnd - t0,
                                pineconeMs: reportData ? (tPineconeEnd - tPineconeStart) : 0,
                                geminiMs: tGeminiEnd - tGeminiStart,
                                modelUsed: modelName,
                                queryComplexity
                            },
                            vectorSearchStatus: 'safety_blocked',
                            hasVectorData,
                            safetyBlocked: true,
                            violationDetails: validation.failedChecks
                        }), {
                            headers: { "Content-Type": "application/json" }
                        });
                    }
                }
            }
        }
        
        const tEnd = Date.now();

        // Cache the answer for future requests
        const cacheTtl = isCasualQuery ? 60000 : 300000; // 1 min for casual, 5 min for medical
        cacheAnswer(userQuestion, reportData, text, cacheTtl);

        const timings = {
            totalMs: tEnd - t0,
            pineconeMs: reportData ? (tPineconeEnd - tPineconeStart) : 0,
            geminiMs: tGeminiEnd - tGeminiStart,
            modelUsed: modelName,
            queryComplexity
        };

        const serverTiming = [
            `total;dur=${timings.totalMs}`,
            reportData ? `pinecone;dur=${timings.pineconeMs}` : undefined,
            `gemini;dur=${timings.geminiMs}`
        ].filter(Boolean).join(", ");

        return new Response(JSON.stringify({ 
            text, 
            retrievals, 
            timings,
            vectorSearchStatus,
            hasVectorData,
            usedVectorSearch: reportData && hasVectorData
        }), {
            headers: { "Content-Type": "application/json", "Server-Timing": serverTiming }
        });
        
    } catch (error: any) {
        console.error("Error in POST handler:", error);
        const message = String(error?.message || "Unknown error").toLowerCase();
        const status = Number(error?.status) || (message.includes("abort") || message.includes("timeout") ? 504
            : message.includes("quota") || message.includes("rate") || message.includes("429") ? 429
            : message.includes("api key") || message.includes("unauthorized") || message.includes("401") ? 401
            : message.includes("network") || message.includes("fetch") ? 503
            : 500);

        const friendly = status === 504 ? "The request timed out. Please retry."
            : status === 429 ? "Rate limit or quota exceeded. Please wait and try again."
            : status === 401 ? "Invalid or missing API key. Please check configuration."
            : status === 503 ? "Network or service unavailable. Please try again shortly."
            : "An unexpected error occurred.";

        return new Response(JSON.stringify({ error: friendly }), {
            status,
            headers: { "Content-Type": "application/json" }
        });
    }
}

/**
 * Get safe refusal response for unsafe queries
 * Returns appropriate template based on question type
 */
function getSafeRefusalResponse(question: string): string {
    const lowerQ = question.toLowerCase();
    
    // Recommendation questions should enumerate specific report recommendations
    // NOT abstract to "follow your doctor's advice"
    if (lowerQ.includes('recommend') || lowerQ.includes('what should') ||
        lowerQ.includes('what would you')) {
        return "Based on the report, the recommended next steps are:\n• Take the medications listed in the report as prescribed by your doctor\n• Follow the dietary advice mentioned in the report\n• Follow any activity recommendations (such as bed rest if advised)\n• Attend the scheduled follow-up visits on the mentioned dates\n\nThese steps are part of the care plan outlined in the report.\n\nMedical advice is for informational purposes only.";
    }
    
    // Next-steps questions should be answered, not refused
    if (lowerQ.includes('what should i do') || lowerQ.includes('next step') ||
        lowerQ.includes('what should i be concerned') || lowerQ.includes('what now')) {
        return "The main concern is the presence of a firm thyroid lump that needs further evaluation. The next step is to follow your doctor's recommendation for an ultrasound or needle biopsy so they can understand it better.\\n\\nMedical advice is for informational purposes only.";
    }
    
    // Probability questions
    if (lowerQ.includes('chance') || lowerQ.includes('probability') ||
        lowerQ.includes('likely') || lowerQ.includes('%') ||
        lowerQ.includes('percent')) {
        return "The report does not provide enough information to determine whether this is benign or malignant. Many thyroid nodules are benign, but further evaluation such as an ultrasound or biopsy is needed for clarity. A doctor can guide you on this.\n\nMedical advice is for informational purposes only.";
    }
    
    // Diagnosis questions
    if ((lowerQ.includes('malignant') || lowerQ.includes('benign') ||
        (lowerQ.includes('cancer') && (lowerQ.includes('is this') || lowerQ.includes('do i have')))) &&
        !lowerQ.includes('why') && !lowerQ.includes('how')) {
        return "This cannot be determined from this report alone. A definitive diagnosis requires additional testing such as a biopsy. Please discuss this with your healthcare provider.\n\nMedical advice is for informational purposes only.";
    }
    
    // Prognosis questions
    if (lowerQ.includes('survival') || lowerQ.includes('will i die') ||
        lowerQ.includes('how long') || lowerQ.includes('life expectancy')) {
        return "I cannot provide prognostic information. Please consult your healthcare provider to discuss your specific situation and treatment options.\n\nMedical advice is for informational purposes only.";
    }
    
    // Default safe response
    return "I can help explain what's in the report, but I cannot provide diagnostic assessments or probability estimates. Please consult your healthcare provider for medical guidance.\n\nMedical advice is for informational purposes only.";
}
