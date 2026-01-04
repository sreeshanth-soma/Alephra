import { Pinecone } from "@pinecone-database/pinecone";
import { modelname, namespace, topK, indexDim, rerankerModel, rerankerMinScore, semanticChunkSize } from "./app/config";
import crypto from "crypto";
import { HfInference } from '@huggingface/inference'

const HF_TOKEN: string = process.env.HF_TOKEN ?? ""
// Initialize HfInference - the SDK automatically uses the new router endpoint
// Set environment variable to ensure correct endpoint is used
process.env.HF_INFERENCE_ENDPOINT = 'https://router.huggingface.co/hf-inference'
const hf = new HfInference(HF_TOKEN)

// Local MCP embedding server client
const MCP_EMBED_HOST = process.env.MCP_EMBED_HOST || '127.0.0.1'
const MCP_EMBED_PORT = Number(process.env.MCP_EMBED_PORT || 8787)
const MCP_EMBED_URL = process.env.MCP_EMBED_URL || `http://${MCP_EMBED_HOST}:${MCP_EMBED_PORT}/embed`

// In-process memo cache (LRU-like with simple size cap)
const localEmbedCache = new Map<string, number[]>()
const LOCAL_CACHE_MAX = 1000

// Query result cache for vector search
const queryResultCache = new Map<string, string>()
const QUERY_CACHE_MAX = 100

// Voice-specific embedding cache for faster voice responses
const voiceEmbedCache = new Map<string, number[]>()
const VOICE_EMBED_CACHE_MAX = 200

// Pre-warm common voice queries for instant responses
const COMMON_VOICE_QUERIES = [
  "what is the diagnosis",
  "what does the report say",
  "what are the symptoms",
  "what medications are prescribed",
  "what is the treatment",
  "what are the test results",
  "what should I do",
  "is this serious",
  "what are the side effects",
  "when should I follow up"
];

// Pre-warm function (call this on server startup)
export async function preWarmVoiceCache() {
  console.log("Pre-warming voice cache with common queries...");
  try {
    const promises = COMMON_VOICE_QUERIES.map(async (query) => {
      try {
        await embedForVoice([query], modelname);
        console.log(`Pre-warmed: ${query}`);
      } catch (error) {
        console.log(`Failed to pre-warm: ${query}`, error);
      }
    });
    await Promise.allSettled(promises);
    console.log("Voice cache pre-warming completed");
  } catch (error) {
    console.error("Voice cache pre-warming failed:", error);
  }
}

function cacheGet(key: string): number[] | undefined {
  const hit = localEmbedCache.get(key)
  if (!hit) return undefined
  // refresh order
  localEmbedCache.delete(key)
  localEmbedCache.set(key, hit)
  return hit
}

function cacheSet(key: string, vec: number[] = []) {
  if (localEmbedCache.has(key)) localEmbedCache.delete(key)
  // defend against non-number entries
  const arr = Array.isArray(vec) ? vec : []
  const clean = arr.map((x: any) => Number(x)).filter((x: number) => Number.isFinite(x))
  localEmbedCache.set(key, clean)
  if (localEmbedCache.size > LOCAL_CACHE_MAX) {
    const firstKey = localEmbedCache.keys().next().value
    if (typeof firstKey !== 'undefined') {
      localEmbedCache.delete(firstKey)
    }
  }
}

async function embedViaMCP(texts: string[], model: string): Promise<number[][]> {
  const body = JSON.stringify({ texts })
  const res = await fetch(MCP_EMBED_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body
  })
  if (!res.ok) throw new Error(`MCP server error ${res.status}`)
  const json = await res.json() as any
  if (!json.success) throw new Error(`MCP server failure: ${json.error || 'unknown'}`)
  const out = (json.embeddings as any[]).map((v: any) => Array.from(v).map((x: any) => Number(x)))
  return out
}

async function embedViaLocalTransformers(texts: string[], model: string): Promise<number[][]> {
  const mod = await import('@xenova/transformers')
  const pipe = await mod.pipeline('feature-extraction', model)
  const outputs: any = await pipe(texts, { pooling: 'mean', normalize: true })
  
  // Handle various output formats from transformers
  let arr: any[] = []
  
  if (Array.isArray(outputs)) {
    arr = outputs
  } else if (outputs && typeof outputs === 'object') {
    // Single output case
    arr = [outputs]
  }
  
  // Normalize each embedding to a flat number array
  const result = arr.map((v: any, idx: number) => {
    try {
      // Handle Tensor-like objects with .data property
      if (v && typeof v === 'object' && 'data' in v) {
        const data = (v as any).data
        // data could be Float32Array, nested array, etc.
        if (data && typeof data[Symbol.iterator] === 'function') {
          return Array.from(data).map((x: any) => Number(x))
        }
      }
      
      // Handle nested arrays [[...]] -> [...]
      if (Array.isArray(v)) {
        if (Array.isArray(v[0]) && typeof v[0][0] === 'number') {
          // Double nested: [[1,2,3]] -> [1,2,3]
          return Array.from(v[0]).map((x: any) => Number(x))
        }
        if (typeof v[0] === 'number') {
          // Already flat: [1,2,3]
          return Array.from(v).map((x: any) => Number(x))
        }
        // Triple nested or deeper - flatten
        const flat = v.flat(3)
        if (flat.length > 0 && typeof flat[0] === 'number') {
          return flat.map((x: any) => Number(x))
        }
      }
      
      // Fallback: try to convert whatever we have
      if (v && typeof v[Symbol.iterator] === 'function') {
        return Array.from(v).map((x: any) => Number(x))
      }
      
      console.warn(`Unexpected embedding format at index ${idx}:`, typeof v)
      return []
    } catch (e) {
      console.error(`Error processing embedding at index ${idx}:`, e)
      return []
    }
  })
  
  return result
}

function hashText(text: string): string {
  // Stable SHA-256 hash for cache keys to avoid very large strings
  return crypto.createHash('sha256').update(text).digest('hex')
}

// Ultra-fast voice embedding function - skip MCP, go straight to HF API
async function embedForVoice(texts: string[], model: string): Promise<number[][]> {
  // Check voice-specific cache first
  const keys = texts.map(t => `voice|${model}|${hashText(t)}`)
  const results: (number[]|undefined)[] = keys.map(k => voiceEmbedCache.get(k))
  const missingIdx: number[] = []
  for (let i = 0; i < results.length; i++) if (!results[i]) missingIdx.push(i)
  
  let computed: number[][] = []
  if (missingIdx.length > 0) {
    // Prefer local MCP embedding server if configured and responsive (lower latency)
    let usedMCP = false
    if (process.env.MCP_EMBED_URL) {
      try {
        // Try MCP with a short timeout (2s) to avoid blocking on a slow/missing MCP
        const payload = missingIdx.map(i => texts[i])
        const mcpPromise = embedViaMCP(payload, model)
        const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('MCP timeout')), 2000))
        const mcpVecs = await Promise.race([mcpPromise, timeout]) as number[][]
        if (Array.isArray(mcpVecs) && mcpVecs.length > 0) {
          computed = mcpVecs
          usedMCP = true
          console.log(`Voice: Used MCP embedding server for ${missingIdx.length} embeddings`)
        }
      } catch (e: any) {
        console.log('MCP embedding attempt failed or timed out, falling back to HF API', (e && e.message) ? e.message : String(e))
      }
    }

    if (!usedMCP) {
      // Fallback to HF API if MCP wasn't used
      if (!process.env.HF_TOKEN) {
        throw new Error("HF_TOKEN required for voice embeddings")
      }
      console.log(`Voice: Generating ${missingIdx.length} embeddings via HF API`);
      const hfOutputs = [] as number[][]

      // Process all missing embeddings in parallel for maximum speed
      const promises = missingIdx.map(async (i) => {
        const apiOutput: any = await hf.featureExtraction({ model, inputs: texts[i] })
        return Array.from(apiOutput).map((x: any) => Number(x))
      })

      const parallelResults = await Promise.all(promises)
      computed = parallelResults
    }

    // Write back to voice cache
    for (let j = 0; j < missingIdx.length; j++) {
      const idx = missingIdx[j]
      const vec = Array.isArray(computed[j]) ? computed[j] : []
      if (voiceEmbedCache.size >= VOICE_EMBED_CACHE_MAX) {
        const firstKey = voiceEmbedCache.keys().next().value
        if (typeof firstKey !== 'undefined') {
          voiceEmbedCache.delete(firstKey)
        }
      }
      voiceEmbedCache.set(keys[idx], vec)
      results[idx] = vec
    }
  }
  return results as number[][]
}

import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
const geminiEmbeddingModel = genAI.getGenerativeModel({ model: "text-embedding-004" });

async function embedViaGemini(texts: string[]): Promise<number[][]> {
  const promises = texts.map(async (text) => {
    try {
      const result = await geminiEmbeddingModel.embedContent(text);
      return result.embedding.values;
    } catch (e) {
      console.error("Gemini embedding failed:", e);
      return [];
    }
  });
  return await Promise.all(promises);
}

async function embedWithFallback(texts: string[], model: string): Promise<number[][]> {
  // serve from in-process cache if available
  const keys = texts.map(t => `gemini|${hashText(t)}`)
  const results: (number[]|undefined)[] = keys.map(k => cacheGet(k))
  const missingIdx: number[] = []
  for (let i = 0; i < results.length; i++) if (!results[i]) missingIdx.push(i)
  
  let computed: number[][] = []
  
  if (missingIdx.length > 0) {
    // Strategy 1: Try Gemini Embeddings (Fastest & Most Reliable)
    try {
        const payload = missingIdx.map(i => texts[i])
        console.log(`Generating ${payload.length} embeddings via Gemini...`);
        computed = await embedViaGemini(payload);
        
        // Check if any failed (empty arrays)
        const hasFailures = computed.some(v => !v || v.length === 0);
        if (hasFailures) throw new Error("Some Gemini embeddings failed");
        
    } catch (e) {
        console.warn("Gemini embedding failed, trying fallbacks...", e);
        
        // Strategy 2: MCP / Local / HF Fallbacks (Original Logic)
        try {
            const payload = missingIdx.map(i => texts[i])
            const mcpVecs = await embedViaMCP(payload, model)
            computed = mcpVecs
        } catch (mcpError) {
             try {
                const payload = missingIdx.map(i => texts[i])
                // Only try local if NOT on Vercel to avoid timeouts/size limits
                if (!process.env.VERCEL) {
                    computed = await embedViaLocalTransformers(payload, model)
                } else {
                    throw new Error("Skipping local transformers on Vercel");
                }
             } catch (localError) {
                 // Final Fallback: HF API
                 if (!process.env.HF_TOKEN) throw localError;
                 const hfVecs = [] as number[][]
                 for (const i of missingIdx) {
                    const apiOutput: any = await hf.featureExtraction({ model, inputs: texts[i] })
                    const vec = Array.from(apiOutput).map((x: any) => Number(x))
                    hfVecs.push(vec)
                 }
                 computed = hfVecs
             }
        }
    }

    // write back to cache
    for (let j = 0; j < missingIdx.length; j++) {
      const idx = missingIdx[j]
      const vec = Array.isArray(computed[j]) ? computed[j] : []
      if (vec.length > 0) {
          cacheSet(keys[idx], vec)
          results[idx] = vec
      }
    }
  }
  return results as number[][]
}

function isValidVector(vec: number[] | undefined): boolean {
  if (!vec || !Array.isArray(vec)) return false
  if (vec.length < 8) return false
  for (let i = 0; i < Math.min(vec.length, 8); i++) {
    if (!Number.isFinite(vec[i])) return false
  }
  return true
}

async function sanitizeEmbeddings(texts: string[], model: string, vectors: number[][]): Promise<number[][]> {
  const invalidIdx: number[] = []
  for (let i = 0; i < vectors.length; i++) {
    if (!isValidVector(vectors[i])) invalidIdx.push(i)
  }
  if (invalidIdx.length === 0) return vectors
  
  console.log(`Sanitizing ${invalidIdx.length} invalid embeddings at indices: ${invalidIdx.join(', ')}`)
  
  // Try multiple fallback strategies for invalid embeddings
  const payload = invalidIdx.map(i => texts[i])
  
  // Strategy 1: Try local transformers
  let recomputed: number[][] = []
  try {
    recomputed = await embedViaLocalTransformers(payload, model)
  } catch (e) {
    console.log('Local transformers fallback failed:', e)
  }
  
  // Strategy 2: If local transformers failed or returned invalid, try HF API
  for (let j = 0; j < invalidIdx.length; j++) {
    const idx = invalidIdx[j]
    let v = recomputed[j]
    
    // Check if this embedding is valid
    if (!isValidVector(v)) {
      console.log(`Embedding at index ${idx} still invalid after local transformers, trying HF API...`)
      
      // Try HuggingFace API as final fallback
      if (process.env.HF_TOKEN) {
        try {
          const apiOutput: any = await hf.featureExtraction({ model, inputs: texts[idx] })
          v = Array.from(apiOutput).map((x: any) => Number(x))
          
          // Handle nested arrays from HF API
          if (Array.isArray(v) && Array.isArray(v[0])) {
            v = v[0] as unknown as number[]
          }
        } catch (hfError) {
          console.log(`HF API fallback failed for index ${idx}:`, hfError)
        }
      }
      
      // Strategy 3: If still invalid, create a zero vector (graceful degradation)
      if (!isValidVector(v)) {
        console.warn(`Could not generate valid embedding for index ${idx}, using zero vector`)
        v = new Array(indexDim).fill(0)
      }
    }
    
    vectors[idx] = v
  }
  
  return vectors
}

type QueryOptions = {
  reportId?: string
  topK?: number
  minScore?: number
}

// Voice-optimized vector search function
export async function queryPineconeVectorStoreForVoice(
  client: Pinecone,
  indexName: string,
  namespace: string,
  query: string,
  options: QueryOptions = {}
): Promise<string> {
  try {
    // Check cache first
    const cacheKey = `voice|${namespace}|${query.substring(0, 200)}|${options.topK || 3}|${options.minScore || 0.7}`;
    const cachedResult = queryResultCache.get(cacheKey);
    if (cachedResult) {
      console.log("Returning cached voice vector search result");
      return cachedResult;
    }

    console.log("Starting voice vector search for query:", query.substring(0, 100) + "...");
    
    // Generate embedding with voice-optimized function
    const embeddingStart = Date.now();
    let [queryEmbedding] = await embedForVoice([query], modelname)
    if (!isValidVector(queryEmbedding)) {
      console.log("Voice embedding failed, trying fallback...");
      [queryEmbedding] = await embedViaLocalTransformers([query], modelname)
    }
    const embeddingTime = Date.now() - embeddingStart;
    console.log(`Voice embedding generated in ${embeddingTime}ms`);
    
    if (!isValidVector(queryEmbedding)) {
      console.error("Failed to generate valid voice embedding");
      return "<nomatches>";
    }

    // Query Pinecone with optimized parameters for voice
    const index = client.Index(indexName);
    const effectiveTopK = Math.max(1, Math.min(options.topK ?? 3, 5)) // Limit to 3 for voice
    const pineconeQuery: any = {
      topK: effectiveTopK,
      vector: queryEmbedding as any,
      includeMetadata: true,
      includeValues: false
    }
    if (options.reportId) {
      pineconeQuery.filter = { reportId: options.reportId }
    }
    
    const queryStart = Date.now();
    const queryResponse = await index.namespace(namespace).query(pineconeQuery);
    const queryTime = Date.now() - queryStart;
    console.log(`Voice Pinecone query completed in ${queryTime}ms, found ${queryResponse.matches.length} matches`);

    if (queryResponse.matches.length > 0) {
      const minScore = options.minScore ?? 0.7;
      
      // Simple score-based filtering (removed broken re-ranker for faster response)
      const filtered = queryResponse.matches
        .filter((m: any) => {
          const score = typeof m.score === 'number' ? m.score : 0;
          return score >= minScore;
        })
        .slice(0, Math.min(effectiveTopK, 3)); // Limit for voice
      
      console.log(`Voice filtered to ${filtered.length} matches above ${minScore}`);
      
      if (filtered.length === 0) {
        console.log("No voice matches above score threshold");
        return "<nomatches>";
      }
      
      const concatenatedRetrievals = filtered
        .map((match: any, index: number) => {
          const score = typeof match.score === 'number' ? match.score.toFixed(3) : 'N/A';
          return `\nClinical Finding ${index+1} (Score: ${score}): \n ${match.metadata?.chunk || ''}`;
        })
        .join(". \n\n");
      
      // Apply context compression for voice (smaller limit)
      const maxVoiceContextChars = 2500;
      const compressedRetrievals = concatenatedRetrievals.length > maxVoiceContextChars
        ? await compressContext(concatenatedRetrievals, query, maxVoiceContextChars)
        : concatenatedRetrievals;
      
      console.log(`Voice returning ${compressedRetrievals.length} characters`);
      
      // Cache the result
      if (queryResultCache.size >= QUERY_CACHE_MAX) {
        const firstKey = queryResultCache.keys().next().value;
        if (typeof firstKey !== 'undefined') {
          queryResultCache.delete(firstKey);
        }
      }
      queryResultCache.set(cacheKey, compressedRetrievals);
      
      return compressedRetrievals;
    } else {
      console.log("No voice matches found in Pinecone");
      const noMatchesResult = "<nomatches>";
      
      // Cache the no matches result too
      if (queryResultCache.size >= QUERY_CACHE_MAX) {
        const firstKey = queryResultCache.keys().next().value;
        if (typeof firstKey !== 'undefined') {
          queryResultCache.delete(firstKey);
        }
      }
      queryResultCache.set(cacheKey, noMatchesResult);
      
      return noMatchesResult;
    }
  } catch (error) {
    console.error("Error in voice vector search:", error);
    return "<nomatches>";
  }
}

export async function queryPineconeVectorStore(
  client: Pinecone,
  indexName: string,
  namespace: string,
  query: string,
  options: QueryOptions = {}
): Promise<string> {
  try {
    // Check cache first
    const cacheKey = `${namespace}|${query.substring(0, 200)}|${options.topK || 5}|${options.minScore || 0.7}`;
    const cachedResult = queryResultCache.get(cacheKey);
    if (cachedResult) {
      console.log("Returning cached vector search result");
      return cachedResult;
    }

    console.log("Starting vector search for query:", query.substring(0, 100) + "...");
    
    // Generate embedding with timeout
    const embeddingStart = Date.now();
    let [queryEmbedding] = await embedWithFallback([query], modelname)
    if (!isValidVector(queryEmbedding)) {
      console.log("Primary embedding failed, trying fallback...");
      [queryEmbedding] = await embedViaLocalTransformers([query], modelname)
    }
    const embeddingTime = Date.now() - embeddingStart;
    console.log(`Embedding generated in ${embeddingTime}ms`);
    
    if (!isValidVector(queryEmbedding)) {
      console.error("Failed to generate valid embedding");
      return "<nomatches>";
    }

    // Query Pinecone with optimized parameters
    const index = client.Index(indexName);
    const effectiveTopK = Math.max(1, Math.min(options.topK ?? 5, topK || 10))
    const pineconeQuery: any = {
      topK: effectiveTopK,
      vector: queryEmbedding as any,
      includeMetadata: true,
      includeValues: false
    }
    if (options.reportId) {
      pineconeQuery.filter = { reportId: options.reportId }
    }
    
    const queryStart = Date.now();
    const queryResponse = await index.namespace(namespace).query(pineconeQuery);
    const queryTime = Date.now() - queryStart;
    console.log(`Pinecone query completed in ${queryTime}ms, found ${queryResponse.matches.length} matches`);

    if (queryResponse.matches.length > 0) {
      const minScore = options.minScore ?? 0.7;
      
      // Simple score-based filtering (removed broken re-ranker for faster response)
      const filtered = queryResponse.matches
        .filter((m: any) => {
          const score = typeof m.score === 'number' ? m.score : 0;
          console.log(`Match score: ${score.toFixed(3)}`);
          return score >= minScore;
        })
        .slice(0, effectiveTopK);
      
      console.log(`Filtered to ${filtered.length} matches above ${minScore} threshold`);
      
      if (filtered.length === 0) {
        console.log("No matches above score threshold");
        return "<nomatches>";
      }
      
      const concatenatedRetrievals = filtered
        .map((match: any, index: number) => {
          const score = typeof match.score === 'number' ? match.score.toFixed(3) : 'N/A';
          return `\nClinical Finding ${index+1} (Score: ${score}): \n ${match.metadata?.chunk || ''}`;
        })
        .join(". \n\n");
      
      // Apply context compression if retrievals are too long
      const maxContextChars = 4000;
      const compressedRetrievals = concatenatedRetrievals.length > maxContextChars
        ? await compressContext(concatenatedRetrievals, query, maxContextChars)
        : concatenatedRetrievals;
      
      console.log(`Returning ${compressedRetrievals.length} characters (original: ${concatenatedRetrievals.length})`);
      
      // Cache the result
      if (queryResultCache.size >= QUERY_CACHE_MAX) {
        const firstKey = queryResultCache.keys().next().value;
        if (typeof firstKey !== 'undefined') {
          queryResultCache.delete(firstKey);
        }
      }
      queryResultCache.set(cacheKey, compressedRetrievals);
      
      return compressedRetrievals;
    } else {
      console.log("No matches found in Pinecone");
      const noMatchesResult = "<nomatches>";
      
      // Cache the no matches result too
      if (queryResultCache.size >= QUERY_CACHE_MAX) {
        const firstKey = queryResultCache.keys().next().value;
        if (typeof firstKey !== 'undefined') {
          queryResultCache.delete(firstKey);
        }
      }
      queryResultCache.set(cacheKey, noMatchesResult);
      
      return noMatchesResult;
    }
  } catch (error) {
    console.error("Error in queryPineconeVectorStore:", error);
    return "<nomatches>";
  }
}

export async function createAndStoreVectorEmbeddings(
  client: Pinecone,
  indexName: string,
  namespace: string,
  reportData: string,
  reportId: string
): Promise<boolean> {
  try {
    console.log("Creating vector embeddings for report:", reportId);
    
    // Split report into chunks for better retrieval
    const chunks = splitTextIntoChunks(reportData, 1000); // 1000 characters per chunk
    if (!Array.isArray(chunks) || chunks.length === 0) {
      console.warn("No content to embed - skipping vector storage");
      return false;
    }

    // Generate chunk-specific embeddings in batch via MCP server (with fallbacks)
    let embeddings = await embedWithFallback(chunks, modelname)
    embeddings = await sanitizeEmbeddings(chunks, modelname, embeddings)
    const dims = embeddings[0]?.length || 0
    console.log("Generated per-chunk embeddings:", { chunks: chunks.length, dims })
    if (dims !== indexDim) {
      console.warn(`Embedding dimension ${dims} does not match Pinecone index dimension ${indexDim}. Normalizing shape...`)
      // Simple pad/trim to match index dimension
      const fixLength = (v: number[]): number[] => {
        if (!Array.isArray(v)) return new Array(indexDim).fill(0)
        if (v.length === indexDim) return v
        if (v.length > indexDim) return v.slice(0, indexDim)
        return [...v, ...new Array(indexDim - v.length).fill(0)]
      }
      embeddings = embeddings.map(fixLength)
    }
    
    const vectors = chunks.map((chunk, index) => ({
      id: `${reportId}_chunk_${index}`,
      values: Array.isArray(embeddings[index]) ? (embeddings[index] as number[]) : new Array(indexDim).fill(0),
      metadata: {
        chunk: chunk,
        reportId: reportId,
        chunkIndex: index,
        totalChunks: chunks.length,
        timestamp: new Date().toISOString()
      }
    }));
    
    console.log(`Storing ${vectors.length} vectors for report ${reportId}`);
    
    // Store vectors in Pinecone
    const index = client.Index(indexName);
    await index.namespace(namespace).upsert(vectors);
    
    console.log("Successfully stored vectors in Pinecone");
    return true;
    
  } catch (error) {
    console.error("Error creating and storing vector embeddings:", error);
    return false;
  }
}

function splitTextIntoChunks(text: string, chunkSize: number = semanticChunkSize): string[] {
  const chunks: string[] = [];
  
  // First, try to split by semantic boundaries (sections, headers, double newlines)
  const semanticSplitters = [
    /\n\n+/,                           // Double newlines (paragraphs)
    /(?=#+\s)/,                        // Markdown headers
    /(?=\*\*[A-Z])/,                   // Bold section headers
    /(?=\d+\.\s+[A-Z])/,               // Numbered sections
    /(?=(?:SECTION|PART|CHAPTER)\s)/i, // Explicit section markers
    /(?=(?:DIAGNOSIS|FINDINGS|RESULTS|IMPRESSION|RECOMMENDATIONS|MEDICATIONS|HISTORY|EXAMINATION):)/i // Medical report sections
  ];
  
  let segments = [text];
  
  // Apply semantic splitting progressively
  for (const splitter of semanticSplitters) {
    const newSegments: string[] = [];
    for (const segment of segments) {
      if (segment.length > chunkSize) {
        const parts = segment.split(splitter).filter(s => s.trim().length > 0);
        newSegments.push(...parts);
      } else {
        newSegments.push(segment);
      }
    }
    segments = newSegments;
  }
  
  // Now combine small segments and split large ones
  let currentChunk = '';
  
  for (const segment of segments) {
    const trimmedSegment = segment.trim();
    if (!trimmedSegment) continue;
    
    if (currentChunk.length + trimmedSegment.length > chunkSize && currentChunk.length > 0) {
      chunks.push(currentChunk.trim());
      currentChunk = trimmedSegment;
    } else {
      currentChunk += (currentChunk ? '\n\n' : '') + trimmedSegment;
    }
  }
  
  if (currentChunk.trim().length > 0) {
    chunks.push(currentChunk.trim());
  }
  
  // Handle any remaining oversized chunks by sentence splitting
  const finalChunks: string[] = [];
  for (const chunk of chunks) {
    if (chunk.length > chunkSize * 1.5) {
      // Fall back to sentence splitting for very long chunks
      const sentences = chunk.split(/[.!?]+/).filter(s => s.trim().length > 0);
      let subChunk = '';
      for (const sentence of sentences) {
        if (subChunk.length + sentence.length > chunkSize && subChunk.length > 0) {
          finalChunks.push(subChunk.trim());
          subChunk = sentence.trim();
        } else {
          subChunk += (subChunk ? '. ' : '') + sentence.trim();
        }
      }
      if (subChunk.trim().length > 0) {
        finalChunks.push(subChunk.trim());
      }
    } else {
      finalChunks.push(chunk);
    }
  }
  
  console.log(`Semantic chunking: ${text.length} chars -> ${finalChunks.length} chunks (avg ${Math.round(text.length / finalChunks.length)} chars/chunk)`);
  return finalChunks;
}

// Cross-encoder re-ranker to improve retrieval quality
// Uses HuggingFace inference API to score query-document pairs
type RetrievedChunk = {
  text: string;
  score: number;
  metadata?: any;
};

async function rerankWithCrossEncoder(
  query: string,
  chunks: RetrievedChunk[],
  topN: number = topK
): Promise<RetrievedChunk[]> {
  if (chunks.length === 0) return [];
  if (chunks.length <= 2) return chunks; // Not worth re-ranking 1-2 results
  
  console.log(`Re-ranking ${chunks.length} chunks with cross-encoder...`);
  const startTime = Date.now();
  
  try {
    // Use HuggingFace feature extraction to get similarity scores
    // The cross-encoder model scores query-document pairs directly
    const rerankedScores: number[] = [];
    
    // Process in parallel for speed
    const scorePromises = chunks.map(async (chunk) => {
      try {
        // Cross-encoder expects query and document as a pair
        // We use the HF API to get the relevance score
        const response: any = await hf.featureExtraction({
          model: rerankerModel,
          inputs: `${query} [SEP] ${chunk.text.substring(0, 512)}` // Limit chunk length
        });
        
        // The cross-encoder returns a score - higher is more relevant
        // Handle both array and single value responses
        const score = Array.isArray(response) 
          ? (Array.isArray(response[0]) ? response[0][0] : response[0])
          : response;
        
        return typeof score === 'number' ? score : 0;
      } catch (error) {
        console.log(`Re-ranker scoring failed for chunk, using original score:`, error);
        return chunk.score; // Fall back to original vector similarity score
      }
    });
    
    const scores = await Promise.all(scorePromises);
    
    // Combine with original scores and chunks
    const reranked = chunks.map((chunk, i) => ({
      ...chunk,
      rerankerScore: scores[i],
      // Combine original vector score with re-ranker score (weighted average)
      combinedScore: chunk.score * 0.3 + scores[i] * 0.7
    }));
    
    // Sort by combined score (descending) and filter by minimum threshold
    const filtered = reranked
      .sort((a, b) => b.combinedScore - a.combinedScore)
      .filter(r => r.combinedScore >= rerankerMinScore || r.score >= 0.7) // Keep if passes either threshold
      .slice(0, topN);
    
    const duration = Date.now() - startTime;
    console.log(`Re-ranking completed in ${duration}ms. Kept ${filtered.length}/${chunks.length} chunks.`);
    
    // Return in RetrievedChunk format with updated scores
    return filtered.map(r => ({
      text: r.text,
      score: r.combinedScore,
      metadata: r.metadata
    }));
  } catch (error) {
    console.error('Cross-encoder re-ranking failed, returning original chunks:', error);
    // Fall back to original chunks sorted by score
    return chunks.sort((a, b) => b.score - a.score).slice(0, topN);
  }
}

// Export the re-ranker for use in query functions
export { rerankWithCrossEncoder };
export type { RetrievedChunk };

// ============================================
// CHECKPOINT 2: CONTEXT COMPRESSION FUNCTIONS
// ============================================

// Common medical report boilerplate patterns to remove
const BOILERPLATE_PATTERNS = [
  // Headers and footers
  /^(page|pg\.?)\s*\d+\s*(of\s*\d+)?$/gim,
  /^(confidential|private|protected health information).*$/gim,
  /^(printed|generated|report date)[:\s].*$/gim,
  /^(laboratory|hospital|clinic|medical center|healthcare).*(address|phone|fax|email).*$/gim,
  
  // Disclaimers
  /^this report is (intended|for|provided).*(\.|$)/gim,
  /^(disclaimer|note|warning)[:\s].*$/gim,
  /^(for (professional|physician|medical) use only).*$/gim,
  /^(results should be interpreted|please consult).*$/gim,
  
  // Metadata
  /^(specimen|sample)\s*(id|number|#)[:\s]*[\w-]+$/gim,
  /^(patient|mrn|dob|date of birth)[:\s]*(id|number)?[:\s]*[\w\/-]+$/gim,
  /^(accession|order|requisition)\s*(id|number|#)?[:\s]*[\w-]+$/gim,
  /^(ordering|referring)\s*(physician|doctor|provider)[:\s].*$/gim,
  
  // Repeated section markers without content
  /^[-=_]{3,}$/gm,
  /^\*{3,}$/gm,
  
  // Watermarks and stamps
  /^\s*(draft|preliminary|final|verified)\s*$/gim,
];

/**
 * Remove common boilerplate text from medical reports
 * Keeps clinically relevant content while removing headers, footers, disclaimers
 */
function removeBoilerplate(text: string): string {
  let cleaned = text;
  
  for (const pattern of BOILERPLATE_PATTERNS) {
    cleaned = cleaned.replace(pattern, '');
  }
  
  // Remove excessive whitespace left behind
  cleaned = cleaned
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\s+|\s+$/gm, '')
    .trim();
  
  const removed = text.length - cleaned.length;
  if (removed > 50) {
    console.log(`Boilerplate removal: ${text.length} -> ${cleaned.length} chars (removed ${removed})`);
  }
  
  return cleaned;
}

/**
 * Extract sentences relevant to the query using keyword matching
 * Returns only sentences that contain query keywords or medical terms
 */
function extractRelevantSentences(text: string, query: string, maxSentences: number = 15): string {
  // Extract keywords from query (remove common words)
  const stopWords = new Set([
    'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
    'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
    'may', 'might', 'must', 'shall', 'can', 'need', 'dare', 'ought', 'used',
    'what', 'which', 'who', 'whom', 'whose', 'where', 'when', 'why', 'how',
    'this', 'that', 'these', 'those', 'my', 'your', 'his', 'her', 'its', 'our', 'their',
    'i', 'me', 'you', 'he', 'she', 'it', 'we', 'they', 'and', 'or', 'but', 'if', 'then',
    'for', 'of', 'to', 'in', 'on', 'at', 'by', 'with', 'about', 'from', 'into',
    'please', 'tell', 'show', 'explain', 'describe', 'give', 'provide'
  ]);
  
  const queryWords = query
    .toLowerCase()
    .split(/\s+/)
    .filter(word => word.length > 2 && !stopWords.has(word));
  
  // Add medical term synonyms for common queries
  const medicalSynonyms: { [key: string]: string[] } = {
    'diagnosis': ['diagnosed', 'condition', 'impression', 'assessment', 'finding'],
    'treatment': ['therapy', 'medication', 'prescription', 'regimen', 'management'],
    'symptoms': ['symptom', 'complaint', 'presenting', 'manifestation', 'sign'],
    'results': ['result', 'value', 'level', 'reading', 'measurement', 'finding'],
    'medication': ['medicine', 'drug', 'tablet', 'capsule', 'prescription'],
    'test': ['examination', 'analysis', 'assay', 'panel', 'screen'],
  };
  
  const expandedKeywords = new Set(queryWords);
  for (const word of queryWords) {
    if (medicalSynonyms[word]) {
      medicalSynonyms[word].forEach(syn => expandedKeywords.add(syn));
    }
  }
  
  // Split into sentences
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 10);
  
  // Score each sentence by keyword matches
  const scoredSentences = sentences.map(sentence => {
    const lowerSentence = sentence.toLowerCase();
    let score = 0;
    
    for (const keyword of Array.from(expandedKeywords)) {
      if (lowerSentence.includes(keyword)) {
        score += 1;
      }
    }
    
    // Boost sentences with medical indicators
    if (/\d+\.?\d*\s*(mg|ml|g|kg|mmol|umol|u\/l|iu|ng|pg|%|mmhg)/i.test(sentence)) {
      score += 0.5; // Contains numeric values with units
    }
    if (/(abnormal|elevated|decreased|low|high|positive|negative|normal)/i.test(sentence)) {
      score += 0.5; // Contains result indicators
    }
    
    return { sentence: sentence.trim(), score };
  });
  
  // Sort by score and take top sentences
  const relevant = scoredSentences
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .map(s => s.sentence);
  
  // If too few relevant sentences, include some high-value medical content
  if (relevant.length < 5) {
    const medicalSentences = sentences
      .filter(s => /(diagnosis|result|finding|medication|treatment|abnormal|elevated|decreased)/i.test(s))
      .slice(0, 10 - relevant.length);
    relevant.push(...medicalSentences.filter(s => !relevant.includes(s)));
  }
  
  const result = relevant.join('. ').trim();
  console.log(`Relevance extraction: ${sentences.length} sentences -> ${relevant.length} relevant (${expandedKeywords.size} keywords)`);
  
  return result || text.substring(0, 2000); // Fallback to truncated original
}

/**
 * Compress context by removing boilerplate and extracting relevant content
 * For very long texts, also applies LLM summarization
 */
async function compressContext(
  text: string, 
  query: string, 
  maxChars: number = 3000
): Promise<string> {
  if (text.length <= maxChars) {
    return text; // Already short enough
  }
  
  console.log(`Compressing context: ${text.length} chars (max: ${maxChars})`);
  
  // Step 1: Remove boilerplate
  let compressed = removeBoilerplate(text);
  
  if (compressed.length <= maxChars) {
    console.log(`After boilerplate removal: ${compressed.length} chars - done`);
    return compressed;
  }
  
  // Step 2: Extract query-relevant sentences
  const maxSentences = Math.max(10, Math.floor(maxChars / 150));
  compressed = extractRelevantSentences(compressed, query, maxSentences);
  
  if (compressed.length <= maxChars) {
    console.log(`After relevance extraction: ${compressed.length} chars - done`);
    return compressed;
  }
  
  // Step 3: If still too long, truncate with ellipsis
  console.log(`Final truncation: ${compressed.length} -> ${maxChars} chars`);
  return compressed.substring(0, maxChars - 3) + '...';
}

// Export compression functions
export { removeBoilerplate, extractRelevantSentences, compressContext };

