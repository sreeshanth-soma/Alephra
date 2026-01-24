import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextRequest, NextResponse } from "next/server";

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const model = genAI.getGenerativeModel({
    model: 'gemini-flash-lite-latest',
    generationConfig: { responseMimeType: "application/json" }
});

const prompt = `You are a medical expert assistant. Analyze the following clinical report text and extract a list of prescribed medicines/medications.

Return the result as a strict JSON array of objects. Each object should have:
- name: (string) Medicine name
- dosage: (string, optional) Dosage info (e.g. 500mg), or empty string if not found
- frequency: (string, optional) Frequency (e.g. 2 times daily, OD, BD), or default "As prescribed"
- duration: (string, optional) Duration (e.g. 5 days), or empty string
- instructions: (string, optional) specific instructions (e.g. after food)

If no medicines are found, return an empty array [].

Report Text:
---
{REPORT_TEXT}
---
`;

export async function POST(req: NextRequest) {
    try {
        const { reportText } = await req.json();

        if (!reportText) {
            return NextResponse.json({ error: "No report text provided" }, { status: 400 });
        }
        
        const fullPrompt = prompt.replace('{REPORT_TEXT}', reportText);

        const result = await model.generateContent(fullPrompt);
        const responseText = result.response.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!responseText) {
            throw new Error("Failed to generate response from the model.");
        }

        let medicines = [];
        try {
            medicines = JSON.parse(responseText);
        } catch (e) {
            console.error("Failed to parse JSON response:", responseText);
            return NextResponse.json({ error: "Failed to parse extracted medicines" }, { status: 500 });
        }

        return NextResponse.json({ medicines });

    } catch (error: any) {
        console.error("Error in extract-medicines API:", error);
        
        return NextResponse.json({ error: error.message || "An error occurred" }, {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}
