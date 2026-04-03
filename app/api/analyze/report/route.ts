import { analyzeWithVision } from "@/lib/gemini";
import { REPORT_DECODER_PROMPT } from "@/lib/prompts";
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
      REPORT_DECODER_PROMPT,
      fileBase64,
      mimeType
    );

    // Parse the JSON from response (strip any markdown code blocks if present)
    const cleanedResponse = responseText.replace(/```json\n?|\n?```/g, "").trim();
    const result = JSON.parse(cleanedResponse);

    // Save to MongoDB (async, don't block response)
    try {
      await connectDB();
      await Analysis.create({
        type: "report",
        input: fileName || "uploaded_report",
        result,
      });
    } catch (dbError) {
      console.error("Failed to save to DB:", dbError);
      // Don't block the response if DB fails
    }

    return Response.json(result);
  } catch (error) {
    console.error("Report analysis error:", error);
    return Response.json(
      { error: "Failed to analyze report. Please try again." },
      { status: 500 }
    );
  }
}
