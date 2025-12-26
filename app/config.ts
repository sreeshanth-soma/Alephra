export const indexName = "med-rag"
export const namespace = "diagnosis2"
export const topK = 4 // Reduced from 5 for tighter retrieval
export const modelname = 'mixedbread-ai/mxbai-embed-large-v1'
export const indexDim = 1024

// Re-ranker configuration
export const rerankerModel = 'cross-encoder/ms-marco-MiniLM-L-6-v2'
export const rerankerMinScore = 0.5 // Minimum score after re-ranking
export const semanticChunkSize = 2000 // Increased from 1000 for semantic chunks



