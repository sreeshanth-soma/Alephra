import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";
import crypto from "crypto";

// Support multiple API keys for fallback
const API_KEYS = [
  process.env.GEMINI_API_KEY,
  process.env.GEMINI_API_KEY_2,  // Add this to your .env file
].filter(Boolean) as string[];

// In-memory cache for predictions (survives during server runtime)
// Key: hash of reportText, Value: { data, timestamp }
const predictionCache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL_MS = 30 * 60 * 1000; // Cache for 30 minutes
const MAX_CACHE_SIZE = 50; // Maximum number of cached predictions

// Generate a hash for the report text to use as cache key
function hashReportText(text: string): string {
  return crypto.createHash('md5').update(text.substring(0, 5000)).digest('hex');
}

// Clean up expired cache entries
function cleanupCache(): void {
  const now = Date.now();
  const entries = Array.from(predictionCache.entries());
  for (const [key, value] of entries) {
    if (now - value.timestamp > CACHE_TTL_MS) {
      predictionCache.delete(key);
    }
  }
  // If still too large, remove oldest entries
  if (predictionCache.size > MAX_CACHE_SIZE) {
    const entries = Array.from(predictionCache.entries());
    entries.sort((a, b) => a[1].timestamp - b[1].timestamp);
    const toRemove = entries.slice(0, entries.length - MAX_CACHE_SIZE);
    toRemove.forEach(([key]) => predictionCache.delete(key));
  }
}

async function tryGenerateContent(prompt: string): Promise<string> {
  let lastError: any = null;
  
  for (let i = 0; i < API_KEYS.length; i++) {
    const apiKey = API_KEYS[i];
    console.log(`Trying API key ${i + 1}/${API_KEYS.length}...`);
    
    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      // Use gemini-pro which has higher rate limits 
      const model = genAI.getGenerativeModel({ model: "gemini-flash-lite-latest" });
      const result = await model.generateContent(prompt);
      const response = result.response;
      console.log(`API key ${i + 1} succeeded!`);
      return response.text();
    } catch (error: any) {
      console.error(`API key ${i + 1} failed:`, error?.message || error);
      lastError = error;
      
      // If it's a rate limit error, try the next key
      if (error?.message?.includes('429') || error?.message?.includes('quota')) {
        console.log(`Rate limit hit on key ${i + 1}, trying next key...`);
        continue;
      }
      
      // For other errors, throw immediately
      throw error;
    }
  }
  
  // All keys failed
  throw lastError || new Error("All API keys exhausted");
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { reportText, previousReports } = body;

    console.log("Predict API called with reportText length:", reportText?.length || 0);

    if (!reportText) {
      return NextResponse.json(
        { error: "Report text is required" },
        { status: 400 }
      );
    }

    // Check cache first
    const cacheKey = hashReportText(reportText);
    cleanupCache();
    
    const cached = predictionCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      console.log("✓ Returning cached prediction (saved API call!)");
      return NextResponse.json(cached.data);
    }

    const hasPreviousReports = previousReports && previousReports.length > 0;
    
    const prompt = `You are an advanced Clinical Decision Support System (CDSS) powered by evidence-based medicine. Analyze this medical report with the precision of a board-certified physician combined with predictive analytics.

## YOUR EXPERTISE INCLUDES:
- Internal Medicine & Primary Care
- Cardiology, Endocrinology, Nephrology, Hepatology, Hematology
- Preventive Medicine & Risk Stratification
- Clinical Laboratory Interpretation
- Pharmacology & Drug Interactions
- Epidemiological Risk Assessment

## ANALYSIS PROTOCOL:

### Step 1: Biomarker Deep Analysis
For each lab value, compare against reference ranges and clinical thresholds:
- **Lipid Panel**: Total Cholesterol (<200 optimal), LDL (<100 optimal, <70 for high-risk), HDL (>40 men, >50 women), Triglycerides (<150)
- **Glycemic Markers**: Fasting Glucose (70-99), HbA1c (<5.7% normal, 5.7-6.4% prediabetes, ≥6.5% diabetes)
- **Renal Function**: Creatinine, BUN, eGFR (>90 normal, 60-89 mild decrease, 30-59 moderate, <30 severe)
- **Liver Function**: ALT, AST, ALP, Bilirubin, Albumin - assess hepatocellular vs cholestatic patterns
- **Cardiac Markers**: Troponin, BNP/NT-proBNP, CRP/hs-CRP for inflammatory risk
- **CBC**: Hemoglobin, WBC differential, Platelet count, MCV, RDW for anemia classification
- **Thyroid**: TSH, Free T4, T3 - identify subclinical vs overt dysfunction
- **Electrolytes**: Na, K, Ca, Mg, Phosphate - assess for imbalances

### Step 2: Pattern Recognition & Correlations
- Identify metabolic syndrome clusters (obesity, hypertension, dyslipidemia, insulin resistance)
- Detect inflammatory patterns suggesting autoimmune or chronic disease
- Recognize organ-specific damage patterns (cardiorenal syndrome, hepatorenal syndrome)
- Identify nutritional deficiencies and their systemic effects
- Assess medication effects and potential interactions

### Step 3: Risk Stratification Algorithms
Apply validated clinical scoring systems where applicable:
- Framingham/ASCVD 10-year cardiovascular risk
- CKD-EPI for kidney disease staging
- MELD score for liver disease severity
- Wells criteria patterns for thrombotic risk
- Diabetes progression risk assessment

### Step 4: Predictive Health Trajectory
Based on current values and trends:
- Calculate disease progression probability
- Estimate time-to-event for major health conditions
- Identify reversible vs irreversible states
- Determine intervention urgency levels

Current Report:
"${reportText.substring(0, 8000)}"

${hasPreviousReports ? `Previous Reports (for longitudinal trend analysis - CRITICAL for trajectory prediction):
${previousReports.slice(0, 3).map((r: string, i: number) => `Report ${i + 1}: "${r.substring(0, 2000)}"`).join("\n\n")}

TREND ANALYSIS REQUIRED: Compare values across reports to identify:
- Deteriorating trends (even if still in normal range - early warning)
- Improving trends (response to treatment)
- Stable concerning values
- Rate of change for progression estimation` : "Note: No previous reports available. Base predictions on current snapshot only."}

## OUTPUT FORMAT - Provide clinically precise analysis:

{
  "highRisks": [
    {
      "condition": "Specific disease/condition name with ICD classification context",
      "currentIndicator": "Exact values from report with reference ranges, e.g., 'HbA1c 7.2% (normal <5.7%, diabetic ≥6.5%)'",
      "pathophysiology": "Brief explanation of why this indicator predicts this condition",
      "timeframe": "Evidence-based timeline, e.g., '2-5 years without intervention based on current trajectory'",
      "riskPercentage": "Estimated probability if calculable, e.g., '35% 10-year CVD risk'",
      "severity": "high"
    }
  ],
  "watchAreas": [
    {
      "metric": "Biomarker or clinical parameter name",
      "currentValue": "Exact value with units",
      "referenceRange": "Normal range for context",
      "concern": "Clinical significance - why this borderline value matters",
      "progressionRisk": "What this could develop into if not addressed",
      "severity": "medium"
    }
  ],
  "positiveIndicators": [
    {
      "metric": "Healthy biomarker",
      "currentValue": "Value with units",
      "status": "How this protects against disease or indicates good health",
      "protectiveFactor": "What diseases this helps prevent",
      "severity": "low"
    }
  ],
  "trends": [
    {
      "metric": "Parameter being tracked",
      "direction": "improving/worsening/stable",
      "values": "Previous → Current values",
      "clinicalImplication": "What this trend means for prognosis",
      "urgency": "How quickly intervention is needed"
    }
  ],
  "recommendations": [
    {
      "priority": "high/medium/low",
      "category": "Lifestyle/Dietary/Medication/Screening/Specialist Referral",
      "action": "Specific, actionable recommendation",
      "reason": "Evidence-based rationale",
      "impact": "Quantified benefit where possible, e.g., '10-15% reduction in cardiovascular events'",
      "timeline": "When to implement and when to reassess"
    }
  ],
  "specialistReferrals": [
    {
      "specialty": "Cardiology/Endocrinology/Nephrology/etc.",
      "reason": "Why referral is indicated",
      "urgency": "Routine/Soon/Urgent"
    }
  ],
  "followUpTests": [
    {
      "test": "Recommended additional test",
      "reason": "What additional information this would provide",
      "timing": "When to perform"
    }
  ],
  "overallRiskScore": 5,
  "riskCategory": "Low/Low-Moderate/Moderate/Moderate-High/High",
  "summary": "3-4 sentence clinical summary: Start with overall health status, highlight the most critical findings, note key protective factors, and end with the most important next step."
}

## CRITICAL INSTRUCTIONS:
1. Be SPECIFIC - use exact values, not vague descriptions
2. Be PREDICTIVE - don't just describe current state, project future trajectory
3. Be ACTIONABLE - recommendations must be implementable
4. Be EVIDENCE-BASED - cite clinical guidelines and risk calculators implicitly
5. Acknowledge NORMAL findings - patients benefit from knowing what's healthy
6. Consider INTERACTIONS - how do different findings affect each other
7. Return ONLY valid JSON, no markdown code blocks or additional text`;

    console.log("Calling Gemini API with fallback support...");
    const responseText = await tryGenerateContent(prompt);
    
    console.log("Gemini response received, length:", responseText.length);
    
    // Clean up response - remove any markdown code blocks
    let cleanedText = responseText
      .replace(/```json\s*/gi, '')
      .replace(/```\s*/g, '')
      .trim();
    
    // Try to extract JSON if it's wrapped in other text
    const jsonMatch = cleanedText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      cleanedText = jsonMatch[0];
    }

    try {
      const data = JSON.parse(cleanedText);
      
      // Cache the successful prediction
      predictionCache.set(cacheKey, { data, timestamp: Date.now() });
      console.log("✓ Prediction cached for future requests");
      
      return NextResponse.json(data);
    } catch (parseError) {
      console.error("JSON Parse Error:", parseError);
      
      // Return a fallback response
      return NextResponse.json({
        highRisks: [],
        watchAreas: [{
          metric: "Analysis Error",
          currentValue: "N/A",
          concern: "Could not parse AI response. Please try again.",
          severity: "medium"
        }],
        positiveIndicators: [],
        trends: [],
        recommendations: [{
          priority: "high",
          action: "Try again",
          reason: "The AI response could not be processed",
          impact: "Retry may provide better results"
        }],
        overallRiskScore: 5,
        summary: "Analysis could not be completed. Please try again."
      });
    }

  } catch (error: any) {
    console.error("Error in predict API:", error?.message || error);
    
    const isRateLimit = error?.message?.includes('429') || error?.message?.includes('quota');
    
    return NextResponse.json(
      { 
        error: isRateLimit ? "Rate limit exceeded on all API keys. Please wait a moment and try again." : "Internal Server Error", 
        details: error?.message 
      },
      { status: isRateLimit ? 429 : 500 }
    );
  }
}