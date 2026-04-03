import { GoogleGenAI } from "@google/genai";

function getVisionClient() {
  const apiKey = process.env.GEMINI_API_KEY_VISION;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY_VISION is not set in environment variables");
  }
  return new GoogleGenAI({ apiKey });
}

function getTextClient() {
  const apiKey = process.env.GEMINI_API_KEY_TEXT;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY_TEXT is not set in environment variables");
  }
  return new GoogleGenAI({ apiKey });
}

const MODEL = "gemini-2.5-flash";

export async function analyzeWithVision(
  prompt: string,
  fileBase64: string,
  mimeType: string
) {
  const ai = getVisionClient();
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [
      {
        role: "user",
        parts: [
          {
            inlineData: {
              data: fileBase64,
              mimeType,
            },
          },
          { text: prompt },
        ],
      },
    ],
  });

  return response.text ?? "";
}

export async function analyzeWithText(prompt: string, userInput: string) {
  const ai = getTextClient();
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [
      {
        role: "user",
        parts: [{ text: `${prompt}\n\nUser Input:\n${userInput}` }],
      },
    ],
  });

  return response.text ?? "";
}
