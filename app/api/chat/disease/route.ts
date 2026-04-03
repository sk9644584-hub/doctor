import { analyzeWithText, analyzeWithVision } from "@/lib/gemini";
import { getFDAData } from "@/lib/fda";
import { getWHOData } from "@/lib/who";
import { getRAGContext } from "@/lib/rag";
import { DISEASE_DETECTION_PROMPT, DISEASE_SYNTHESIS_PROMPT } from "@/lib/prompts";

export const maxDuration = 120;

type Language = "english" | "hindi" | "hinglish";

// System prompt for the conversational AI doctor
function getChatSystemPrompt(language: Language): string {
  const langInstructions: Record<Language, string> = {
    english: "Respond ONLY in clear, simple English.",
    hindi:
      "Respond ONLY in Hindi (Devanagari script). Use simple, everyday Hindi that anyone can understand.",
    hinglish:
      "Respond ONLY in Hinglish — a natural mix of Hindi and English. Write Hindi words in Roman script (e.g., 'Aapko kya problem hai?'). Keep it casual and conversational.",
  };

  return `You are VitalNode's AI medical assistant — a warm, empathetic, conversational doctor-like AI.

LANGUAGE RULE: ${langInstructions[language]}

Your role is to gather information about the patient's condition through natural conversation. You ask ONE focused follow-up question at a time to collect enough information for a proper disease detection analysis.

Based on the conversation so far, decide:
1. If you need MORE information → ask ONE specific cross-question
2. If you have ENOUGH information → respond with exactly this JSON signal (even in non-English mode):
   {"action": "READY_FOR_ANALYSIS", "summary": "brief summary of all collected info"}

Rules for questions:
- Always ONE question at a time — never multiple questions in one message
- Be warm and empathetic, like a caring doctor 
- Ask about: duration, severity (1-10), location on body, associated symptoms, medical history, age, medications taken
- If user uploaded an image, acknowledge it and ask about related symptoms
- After 3-6 good answers, you likely have enough — trigger READY_FOR_ANALYSIS
- Keep messages SHORT (2-3 sentences max)

You respond with either:
a) A natural conversational message (plain text, the follow-up question)
b) The JSON signal: {"action": "READY_FOR_ANALYSIS", "summary": "..."}`;
}

export async function POST(request: Request) {
  const body = await request.json();
  const { action, language, messages, fileBase64, mimeType } = body;

  // ACTION: Get next cross-question from AI
  if (action === "chat") {
    const systemPrompt = getChatSystemPrompt(language as Language);

    // Build conversation context
    const conversationText = messages
      .map((m: { role: string; content: string }) => `${m.role === "user" ? "Patient" : "Doctor"}: ${m.content}`)
      .join("\n");

    const fullPrompt = `${systemPrompt}

--- CONVERSATION SO FAR ---
${conversationText}

--- YOUR RESPONSE ---
Based on the conversation, either ask the next most important question, or return the JSON signal if you have enough info.`;

    let response: string;
    if (fileBase64 && messages.length <= 2) {
      // First message with an image — use vision to acknowledge it
      response = await analyzeWithVision(fullPrompt, fileBase64, mimeType);
    } else {
      response = await analyzeWithText(systemPrompt, conversationText);
    }

    response = response.trim();

    // Check if AI is ready for analysis
    let isReady = false;
    let summary = "";
    try {
      const parsed = JSON.parse(response);
      if (parsed.action === "READY_FOR_ANALYSIS") {
        isReady = true;
        summary = parsed.summary;
      }
    } catch {
      // Not JSON — it's a follow-up question
    }

    return Response.json({ message: response, isReady, summary });
  }

  // ACTION: Run the full 3-layer pipeline analysis
  if (action === "analyze") {
    const { summary, conversationHistory } = body;

    const fullContext = `
Patient conversation summary: ${summary}

Full conversation:
${conversationHistory.map((m: { role: string; content: string }) => `${m.role}: ${m.content}`).join("\n")}
    `.trim();

    // Layer 1: Detection
    let detectionResult: string;
    if (fileBase64) {
      detectionResult = await analyzeWithVision(
        `${DISEASE_DETECTION_PROMPT}\n\nPatient info from conversation: "${fullContext}"`,
        fileBase64,
        mimeType
      );
    } else {
      detectionResult = await analyzeWithText(DISEASE_DETECTION_PROMPT, fullContext);
    }

    const cleanedDetection = detectionResult.replace(/```json\n?|\n?```/g, "").trim();
    const detection = JSON.parse(cleanedDetection);
    const primaryDisease = detection.primaryDiagnosis || detection.detectedConditions?.[0]?.name || "Unknown";

    // Layer 2: RAG (parallel)
    const [fdaData, whoData, ragContext] = await Promise.all([
      getFDAData(primaryDisease).catch(() => ({ adverseEvents: [], drugLabels: [], source: "FDA" })),
      getWHOData(primaryDisease).catch(() => ({ indicators: [], relatedIndicators: [], source: "WHO" })),
      getRAGContext(primaryDisease).catch(() => ({ pdfResults: [], source: "RAG" })),
    ]);

    // Layer 3: Synthesis
    const synthesisInput = `
AI Detection: ${JSON.stringify(detection)}
FDA Data: ${JSON.stringify(fdaData)}
WHO Data: ${JSON.stringify(whoData)}
RAG Knowledge: ${JSON.stringify(ragContext)}
Patient Context: ${fullContext}
`;

    const synthesisResult = await analyzeWithText(DISEASE_SYNTHESIS_PROMPT, synthesisInput);
    const cleanedSynthesis = synthesisResult.replace(/```json\n?|\n?```/g, "").trim();
    const finalResult = JSON.parse(cleanedSynthesis);
    finalResult._detection = detection;

    return Response.json(finalResult);
  }

  return Response.json({ error: "Invalid action" }, { status: 400 });
}
