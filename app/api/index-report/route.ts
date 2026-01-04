import { NextRequest, NextResponse } from "next/server";
import { Pinecone } from "@pinecone-database/pinecone";
import { createAndStoreVectorEmbeddings } from "@/utils";

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Initialize Pinecone
const pinecone = new Pinecone({
    apiKey: process.env.PINECONE_API_KEY ?? "",
});

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { reportText, reportId } = body;

        if (!reportText || !reportId) {
             return NextResponse.json({ error: "Missing reportText or reportId" }, { status: 400 });
        }

        console.log(`[API] Starting background indexing for report: ${reportId}`);

        const success = await createAndStoreVectorEmbeddings(
            pinecone,
            'med-rag', // index name
            'diagnosis2', // namespace
            reportText,
            reportId
        );

        if (success) {
            console.log(`[API] Successfully indexed report: ${reportId}`);
            return NextResponse.json({ success: true });
        } else {
            console.warn(`[API] Failed to index report: ${reportId}`);
            return NextResponse.json({ success: false, error: "Embedding generation failed" }, { status: 500 });
        }

    } catch (error) {
        console.error("[API] Error in index-report:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
