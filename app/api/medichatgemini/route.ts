import { queryPineconeVectorStore } from "@/utils";
import { Pinecone } from "@pinecone-database/pinecone";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { indexName, namespace } from "@/app/config";
import { MEDICAL_CHAT_PROMPT, CASUAL_PROMPT, isIdentityQuery, IDENTITY_RESPONSE } from "@/lib/prompts";
import { classifyQuery, getCachedAnswer, cacheAnswer, getModelForQuery, MODELS } from "@/lib/query-router";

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

        const vectorSearchStatus = retrievals === "<nomatches>" ? "no_matches" : "success";
        const hasVectorData = retrievals !== "<nomatches>" && retrievals.length > 50;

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
