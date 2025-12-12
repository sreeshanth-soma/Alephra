import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";

// Initialize Gemini
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const model = genAI.getGenerativeModel({ model: "gemini-flash-lite-latest" });

export async function POST(req: Request) {
  try {
    const { reportText } = await req.json();

    if (!reportText) {
      return NextResponse.json(
        { error: "Report text is required" },
        { status: 400 }
      );
    }

    const prompt = `
      Analyze the following medical report text and identify the patient's key medical conditions, diseases, or health situations.
      Then, based on these conditions, suggest relevant Indian Government Health Schemes (Central or State) that the patient might be eligible for.
      Focus on major schemes like Ayushman Bharat (PMJAY), Pradhan Mantri Bhartiya Janaushadhi Pariyojana (PMBJP), Rashtriya Arogya Nidhi (RAN), Health Minister's Discretionary Grant (HMDG), etc.

      Report Text:
      "${reportText.substring(0, 10000)}"

      Return the response in strictly valid JSON format with the following structure:
      {
        "conditions": ["condition1", "condition2"],
        "schemes": [
          {
            "name": "Scheme Name",
            "description": "Brief description of the scheme and how it helps.",
            "eligibility": "Why this patient might be eligible based on the report.",
            "website": "Official website URL (if known, otherwise null)"
          }
        ]
      }
      
      If no specific schemes are found for the condition, suggest general wellness schemes like PMJAY.
      Do not include markdown formatting (like \`\`\`json). Just return the raw JSON string.
    `;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    
    // Clean up the response text in case it contains markdown code blocks
    const cleanedText = responseText.replace(/```json/g, '').replace(/```/g, '').trim();

    try {
      const data = JSON.parse(cleanedText);
      return NextResponse.json(data);
    } catch (parseError) {
      console.error("JSON Parse Error:", parseError);
      console.log("Raw Response:", responseText);
      return NextResponse.json(
        { error: "Failed to parse AI response", raw: responseText },
        { status: 500 }
      );
    }

  } catch (error) {
    console.error("Error in schemes API:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
