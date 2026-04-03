import { analyzeWithVision } from "@/lib/gemini";
import { PRESCRIPTION_PROMPT } from "@/lib/prompts";
import { connectDB } from "@/lib/mongodb";
import { Analysis } from "@/models/Analysis";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { fileBase64, mimeType, fileName } = body;

    if (!fileBase64 || !mimeType) {
      return Response.json(
        { error: "File data and MIME type are required" },
        { status: 400 }
      );
    }

    const responseText = await analyzeWithVision(
      PRESCRIPTION_PROMPT,
      fileBase64,
      mimeType
    );

    const cleanedResponse = responseText.replace(/```json\n?|\n?```/g, "").trim();
    const result = JSON.parse(cleanedResponse);

    // Save to MongoDB
    try {
      await connectDB();
      await Analysis.create({
        type: "prescription",
        input: fileName || "uploaded_prescription",
        result,
      });
    } catch (dbError) {
      console.error("Failed to save to DB:", dbError);
    }

    return Response.json(result);
  } catch (error) {
    console.error("Prescription analysis error:", error);
    return Response.json(
      { error: "Failed to analyze prescription. Please try again." },
      { status: 500 }
    );
  }
}
