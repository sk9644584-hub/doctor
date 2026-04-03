import { analyzeWithText } from "@/lib/gemini";
import { SYMPTOM_TRIAGE_PROMPT } from "@/lib/prompts";
import { connectDB } from "@/lib/mongodb";
import { Analysis } from "@/models/Analysis";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { symptoms } = body;

    if (!symptoms || typeof symptoms !== "string" || symptoms.trim().length === 0) {
      return Response.json(
        { error: "Please describe your symptoms" },
        { status: 400 }
      );
    }

    const responseText = await analyzeWithText(
      SYMPTOM_TRIAGE_PROMPT,
      symptoms.trim()
    );

    const cleanedResponse = responseText.replace(/```json\n?|\n?```/g, "").trim();
    const result = JSON.parse(cleanedResponse);

    // Save to MongoDB
    try {
      await connectDB();
      await Analysis.create({
        type: "symptoms",
        input: symptoms.slice(0, 200), // Truncate for storage
        result,
      });
    } catch (dbError) {
      console.error("Failed to save to DB:", dbError);
    }

    return Response.json(result);
  } catch (error) {
    console.error("Symptom triage error:", error);
    return Response.json(
      { error: "Failed to analyze symptoms. Please try again." },
      { status: 500 }
    );
  }
}
