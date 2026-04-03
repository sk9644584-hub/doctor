import { analyzeWithVision, analyzeWithText } from "@/lib/gemini";
import {
  DISEASE_DETECTION_PROMPT,
  DISEASE_SYNTHESIS_PROMPT,
} from "@/lib/prompts";
import { getFDAData } from "@/lib/fda";
import { getWHOData } from "@/lib/who";
import { getRAGContext } from "@/lib/rag";
import { connectDB } from "@/lib/mongodb";
import { Analysis } from "@/models/Analysis";

export const maxDuration = 120; // Allow longer execution for 3-layer pipeline

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { fileBase64, mimeType, symptoms, fileName } = body;

    if (!fileBase64 && !symptoms) {
      return Response.json(
        { error: "Please provide an image, text description, or both" },
        { status: 400 }
      );
    }

    // ========== LAYER 1: Disease Detection (AI Agent) ==========
    let detectionResult: string;

    if (fileBase64 && symptoms) {
      // BOTH image + text: send image with text as combined prompt
      detectionResult = await analyzeWithVision(
        `${DISEASE_DETECTION_PROMPT}\n\nPatient's description: "${symptoms}"`,
        fileBase64,
        mimeType
      );
    } else if (fileBase64) {
      // Image only
      detectionResult = await analyzeWithVision(
        DISEASE_DETECTION_PROMPT,
        fileBase64,
        mimeType
      );
    } else {
      // Text only
      detectionResult = await analyzeWithText(
        DISEASE_DETECTION_PROMPT,
        symptoms
      );
    }

    const cleanedDetection = detectionResult
      .replace(/```json\n?|\n?```/g, "")
      .trim();
    const detection = JSON.parse(cleanedDetection);

    // Get primary disease name for data fetching
    const primaryDisease =
      detection.primaryDiagnosis ||
      detection.detectedConditions?.[0]?.name ||
      "Unknown";

    // ========== LAYER 2: RAG (Data Agent) ==========
    // Fetch from all sources in parallel
    const [fdaData, whoData, ragContext] = await Promise.all([
      getFDAData(primaryDisease).catch((e) => {
        console.error("FDA fetch error:", e);
        return { adverseEvents: [], drugLabels: [], source: "FDA (error)" };
      }),
      getWHOData(primaryDisease).catch((e) => {
        console.error("WHO fetch error:", e);
        return { indicators: [], relatedIndicators: [], source: "WHO (error)" };
      }),
      getRAGContext(primaryDisease).catch((e) => {
        console.error("RAG fetch error:", e);
        return { pdfResults: [], source: "RAG (error)" };
      }),
    ]);

    // ========== LAYER 3: AI Model (Synthesis) ==========
    const synthesisInput = `
Here is all the data collected. Synthesize this into a comprehensive report.

=== AI DETECTION RESULTS ===
${JSON.stringify(detection, null, 2)}

=== FDA DATA (Drug Events & Labels) ===
${JSON.stringify(fdaData, null, 2)}

=== WHO GLOBAL HEALTH DATA ===
${JSON.stringify(whoData, null, 2)}

=== RAG KNOWLEDGE BASE (PDF Documents) ===
${JSON.stringify(ragContext, null, 2)}
`;

    const synthesisResult = await analyzeWithText(
      DISEASE_SYNTHESIS_PROMPT,
      synthesisInput
    );

    const cleanedSynthesis = synthesisResult
      .replace(/```json\n?|\n?```/g, "")
      .trim();
    const finalResult = JSON.parse(cleanedSynthesis);

    // Add metadata
    finalResult._meta = {
      detectionRaw: detection,
      dataSources: {
        fda: fdaData.source,
        who: whoData.source,
        rag: ragContext.source,
      },
      timestamp: new Date().toISOString(),
    };

    // Save to MongoDB (async)
    try {
      await connectDB();
      await Analysis.create({
        type: "disease" as "report" | "prescription" | "symptoms",
        input: symptoms || fileName || "image_upload",
        result: finalResult,
      });
    } catch (dbError) {
      console.error("Failed to save to DB:", dbError);
    }

    return Response.json(finalResult);
  } catch (error) {
    console.error("Disease detection pipeline error:", error);
    return Response.json(
      {
        error:
          "Failed to complete disease analysis. Please try again with a clearer image or more detailed description.",
      },
      { status: 500 }
    );
  }
}
