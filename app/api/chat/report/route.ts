import { analyzeWithText, analyzeWithVision } from "@/lib/gemini";
import { REPORT_DECODER_PROMPT } from "@/lib/prompts";
import { getFDAData } from "@/lib/fda";
import { getWHOData } from "@/lib/who";
import { getRAGContext } from "@/lib/rag";
import { connectDB } from "@/lib/mongodb";
import { Analysis } from "@/models/Analysis";

export const maxDuration = 120;

type Language = "english" | "hindi" | "hinglish";

const langRule: Record<Language, string> = {
  english: "Respond ONLY in clear, simple English.",
  hindi: "Respond ONLY in Hindi (Devanagari script). Use simple everyday Hindi.",
  hinglish: "Respond ONLY in Hinglish — Roman Hindi mixed with English (e.g., 'Aapka report dekhke lagta hai...'). Keep it casual.",
};

function getChatPrompt(language: Language): string {
  return `You are VitalNode's friendly medical report assistant.

LANGUAGE RULE: ${langRule[language]}

The patient wants to tell you their medical test values manually. Collect test names and results through conversation — ONE question at a time.

Ask about:
- Which tests were done (CBC, Blood Sugar, Thyroid, LFT, KFT, Lipid Profile, etc.)
- The values for each test and normal range if they know it
- Any values the doctor highlighted as concerning
- Their age and any existing conditions (for context)

Once you have at least 3-4 test values OR the patient says they're done, respond with:
{"action": "READY_FOR_ANALYSIS", "collectedData": "structured summary of all test names and values"}

Otherwise ask the next most useful question. Keep messages SHORT (2-3 sentences). Be warm and helpful.`;
}

// RAG enrichment prompt
const RAG_REPORT_PROMPT = `You are a medical AI assistant analyzing a patient's decoded lab report. You have:
1. The decoded report (test values, red flags, normal results)
2. FDA drug data related to conditions found
3. WHO global statistics
4. Knowledge from medical PDFs

Generate a concise RAG-enriched context object with ONLY valid JSON (no markdown):
{
  "conditionsIdentified": ["condition1", "condition2"],
  "globalContext": "Brief WHO statistics about conditions found in this report",
  "indianContext": "India-specific data about these conditions from PDF knowledge base",
  "relatedMedications": [
    { "name": "drug name", "usage": "what it treats", "fdaNote": "any FDA warning" }
  ],
  "lifestyleRecommendations": ["recommendation 1", "recommendation 2"],
  "additionalRisk": "Any additional risk factors or patterns from the data"
}`;

async function runRAGEnrichment(reportResult: Record<string, unknown>) {
  // Extract conditions from red flags
  const redFlags = (reportResult.redFlags as { testName: string }[]) || [];
  const conditions = redFlags.map((f) => f.testName).join(", ") || "general health panel";

  const [fdaData, whoData, ragContext] = await Promise.all([
    getFDAData(conditions).catch(() => ({ adverseEvents: [], drugLabels: [], source: "FDA" })),
    getWHOData(conditions).catch(() => ({ indicators: [], relatedIndicators: [], source: "WHO" })),
    getRAGContext(conditions).catch(() => ({ pdfResults: [], source: "RAG" })),
  ]);

  const synthesisInput = `
Decoded Report:
${JSON.stringify(reportResult)}

FDA Data: ${JSON.stringify(fdaData)}
WHO Data: ${JSON.stringify(whoData)}
RAG Knowledge: ${JSON.stringify(ragContext)}
`;

  const ragResult = await analyzeWithText(RAG_REPORT_PROMPT, synthesisInput);
  const cleaned = ragResult.replace(/```json\n?|\n?```/g, "").trim();
  return JSON.parse(cleaned);
}

export async function POST(request: Request) {
  const body = await request.json();
  const { action, language, messages, fileBase64, mimeType, fileName } = body;

  // ACTION: Immediate analysis from uploaded file + RAG enrichment
  if (action === "analyze_file") {
    // Layer 1: Decode the report
    const result = await analyzeWithVision(REPORT_DECODER_PROMPT, fileBase64, mimeType);
    const cleaned = result.replace(/```json\n?|\n?```/g, "").trim();
    const parsed = JSON.parse(cleaned);

    // Layer 2+3: RAG enrichment (parallel after report decode)
    let ragEnrichment = null;
    try {
      ragEnrichment = await runRAGEnrichment(parsed);
    } catch (e) {
      console.error("RAG enrichment failed:", e);
    }

    const finalResult = { ...parsed, ragEnrichment };

    connectDB()
      .then(() => Analysis.create({ type: "report", input: fileName || "file_upload", result: finalResult }))
      .catch(console.error);

    return Response.json(finalResult);
  }

  // ACTION: Chat cross-question (manual field collection)
  if (action === "chat") {
    const systemPrompt = getChatPrompt(language as Language);
    const conversationText = messages
      .map((m: { role: string; content: string }) =>
        `${m.role === "user" ? "Patient" : "Assistant"}: ${m.content}`
      )
      .join("\n");

    const response = await analyzeWithText(systemPrompt, conversationText);
    const trimmed = response.trim();

    let isReady = false;
    let collectedData = "";
    try {
      const p = JSON.parse(trimmed);
      if (p.action === "READY_FOR_ANALYSIS") {
        isReady = true;
        collectedData = p.collectedData;
      }
    } catch { /* normal message */ }

    return Response.json({ message: trimmed, isReady, collectedData });
  }

  // ACTION: Final analysis from collected chat data + RAG
  if (action === "analyze_text") {
    const { collectedData, conversationHistory } = body;
    const fullInput = `
Patient's medical test data (collected via conversation):
${collectedData}

Full conversation:
${(conversationHistory as { role: string; content: string }[])
  .map((m) => `${m.role}: ${m.content}`)
  .join("\n")}
    `.trim();

    // Layer 1: Decode
    const result = await analyzeWithText(REPORT_DECODER_PROMPT, fullInput);
    const cleaned = result.replace(/```json\n?|\n?```/g, "").trim();
    const parsed = JSON.parse(cleaned);

    // Layer 2+3: RAG
    let ragEnrichment = null;
    try {
      ragEnrichment = await runRAGEnrichment(parsed);
    } catch (e) {
      console.error("RAG enrichment failed:", e);
    }

    const finalResult = { ...parsed, ragEnrichment };

    connectDB()
      .then(() =>
        Analysis.create({ type: "report", input: collectedData.slice(0, 200), result: finalResult })
      )
      .catch(console.error);

    return Response.json(finalResult);
  }

  return Response.json({ error: "Invalid action" }, { status: 400 });
}
