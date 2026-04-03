import fs from "fs";
import path from "path";
import { analyzeWithVision } from "@/lib/gemini";

// Cache PDF data in memory after first read
let cachedPDFs: { indGov: string; who1: string } | null = null;

function loadPDFs() {
  if (cachedPDFs) return cachedPDFs;

  const dataDir = path.join(process.cwd(), "data");

  const indGovPath = path.join(dataDir, "INDgov.pdf");
  const who1Path = path.join(dataDir, "WHO1.pdf");

  const indGovBase64 = fs.existsSync(indGovPath)
    ? fs.readFileSync(indGovPath).toString("base64")
    : "";

  const who1Base64 = fs.existsSync(who1Path)
    ? fs.readFileSync(who1Path).toString("base64")
    : "";

  cachedPDFs = { indGov: indGovBase64, who1: who1Base64 };
  return cachedPDFs;
}

const RAG_EXTRACTION_PROMPT = `You are a medical research assistant. You have been given a medical/health PDF document and a disease name.

Your task: Extract ALL relevant information from this PDF that relates to the given disease or condition. Include:
- Historical data, statistics, prevalence
- Treatment guidelines, protocols
- Risk factors, prevention measures
- Epidemiological data
- Any government policies or recommendations

If the PDF does not contain relevant information about this specific disease, return whatever related health data you can find.

You MUST respond with ONLY valid JSON (no markdown, no code blocks):
{
  "relevantExtracts": [
    {
      "topic": "Brief topic title",
      "content": "The extracted information",
      "relevance": "How this relates to the disease"
    }
  ],
  "overallRelevance": "High/Medium/Low",
  "summary": "Brief summary of what was found"
}

Disease to search for:`;

export async function getRAGContext(disease: string) {
  const pdfs = loadPDFs();
  const results: { source: string; data: unknown }[] = [];

  // Process INDgov.pdf
  if (pdfs.indGov) {
    try {
      const indGovResult = await analyzeWithVision(
        `${RAG_EXTRACTION_PROMPT} "${disease}"`,
        pdfs.indGov,
        "application/pdf"
      );
      const cleaned = indGovResult.replace(/```json\n?|\n?```/g, "").trim();
      results.push({
        source: "INDgov.pdf (Indian Government Health Data)",
        data: JSON.parse(cleaned),
      });
    } catch (error) {
      console.error("RAG INDgov.pdf error:", error);
      results.push({
        source: "INDgov.pdf",
        data: { error: "Could not extract data from this document" },
      });
    }
  }

  // Process WHO1.pdf
  if (pdfs.who1) {
    try {
      const who1Result = await analyzeWithVision(
        `${RAG_EXTRACTION_PROMPT} "${disease}"`,
        pdfs.who1,
        "application/pdf"
      );
      const cleaned = who1Result.replace(/```json\n?|\n?```/g, "").trim();
      results.push({
        source: "WHO1.pdf (World Health Organization Report)",
        data: JSON.parse(cleaned),
      });
    } catch (error) {
      console.error("RAG WHO1.pdf error:", error);
      results.push({
        source: "WHO1.pdf",
        data: { error: "Could not extract data from this document" },
      });
    }
  }

  return {
    pdfResults: results,
    source: "RAG Knowledge Base (INDgov.pdf, WHO1.pdf)",
  };
}
