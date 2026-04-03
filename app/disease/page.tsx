"use client";

import { useState, useRef, useEffect } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import FileUpload from "@/components/FileUpload";

type Language = "english" | "hindi" | "hinglish";
type ChatStage = "language" | "mode" | "chatting" | "analyzing" | "results";

interface Message {
  role: "user" | "ai";
  content: string;
  isTyping?: boolean;
}

interface DrugInfo {
  name: string;
  type: string;
  usage: string;
  commonSideEffects: string[];
  fdaWarnings: string;
}

interface AnalysisResult {
  diagnosis: { primaryCondition: string; confidence: string; description: string; affectedSystem: string };
  riskAssessment: { level: string; factors: string[]; explanation: string };
  historicalContext: { globalPrevalence: string; regionalData: string; trend: string; notableFindings: string };
  treatment: { recommendedDrugs: DrugInfo[]; nonDrugTreatments: string[]; specialist: string };
  preventiveMeasures: string[];
  immediateActions: string[];
  sources: string[];
  disclaimer: string;
}

const riskStyle: Record<string, { text: string; bg: string; border: string; icon: string }> = {
  Low: { text: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/25", icon: "🟢" },
  Medium: { text: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/25", icon: "🟡" },
  High: { text: "text-orange-400", bg: "bg-orange-500/10", border: "border-orange-500/25", icon: "🟠" },
  Critical: { text: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/25", icon: "🔴" },
};

const greetings: Record<Language, string> = {
  english: "Hello! I'm VitalNode AI, your medical assistant. How can I help you today? Would you like to upload a photo of symptoms, or would you prefer to describe what you're feeling in words? You can also do both!",
  hindi: "नमस्ते! मैं VitalNode AI हूँ, आपका मेडिकल असिस्टेंट। आज आपकी क्या समस्या है? क्या आप अपने लक्षणों की फोटो अपलोड करना चाहेंगे, या बताना चाहेंगे कि आपको क्या महसूस हो रहा है? आप दोनों भी कर सकते हैं!",
  hinglish: "Hello! Main VitalNode AI hoon, aapka medical assistant. Aaj aapko kya problem hai? Kya aap symptoms ki photo upload karna chahenge, ya sirf baat karke batana chahenge? Dono bhi kar sakte hain!",
};

export default function DiseaseChatPage() {
  const [stage, setStage] = useState<ChatStage>("language");
  const [language, setLanguage] = useState<Language>("english");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [fileData, setFileData] = useState<{ base64: string; mimeType: string; fileName: string } | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [collectedSummary, setCollectedSummary] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, stage]);

  function addAIMessage(content: string) {
    setMessages((prev) => [...prev, { role: "ai", content }]);
  }

  function addUserMessage(content: string) {
    setMessages((prev) => [...prev, { role: "user", content }]);
  }

  function selectLanguage(lang: Language) {
    setLanguage(lang);
    setStage("chatting");
    setMessages([{ role: "ai", content: greetings[lang] }]);
  }

  async function sendMessage() {
    if (!input.trim() && !fileData) return;

    const userText = input.trim();
    setInput("");

    // Build user message content
    const displayContent = fileData
      ? userText
        ? `📷 [Image uploaded] ${userText}`
        : "📷 [Image uploaded]"
      : userText;

    addUserMessage(displayContent);
    setIsLoading(true);

    const newMessages = [
      ...messages,
      { role: "user" as const, content: displayContent },
    ];

    try {
      const res = await fetch("/api/chat/disease", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "chat",
          language,
          messages: newMessages,
          fileBase64: fileData?.base64 || null,
          mimeType: fileData?.mimeType || null,
        }),
      });

      const data = await res.json();

      if (data.isReady) {
        // AI has enough info — trigger final analysis
        setCollectedSummary(data.summary);
        addAIMessage(
          language === "english"
            ? "I have enough information now. Running the full analysis with FDA, WHO, and global health data... 🔬"
            : language === "hindi"
            ? "मेरे पास अब पर्याप्त जानकारी है। FDA, WHO और वैश्विक स्वास्थ्य डेटा के साथ पूरा विश्लेषण चल रहा है... 🔬"
            : "Mere paas ab kaafi jaankari hai. FDA, WHO aur global health data ke saath poora analysis ho raha hai... 🔬"
        );
        setStage("analyzing");
        await runAnalysis(data.summary, newMessages, fileData);
      } else {
        addAIMessage(data.message);
        // Check if they want to upload after mentioning it
        if (
          userText.toLowerCase().includes("upload") ||
          userText.toLowerCase().includes("photo") ||
          userText.toLowerCase().includes("image") ||
          userText.includes("फोटो") ||
          userText.toLowerCase().includes("pic")
        ) {
          setShowUpload(true);
        }
      }
    } catch (err) {
      console.error(err);
      addAIMessage("Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  async function runAnalysis(
    summary: string,
    history: Message[],
    file: typeof fileData
  ) {
    try {
      const res = await fetch("/api/chat/disease", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "analyze",
          language,
          summary,
          conversationHistory: history,
          fileBase64: file?.base64 || null,
          mimeType: file?.mimeType || null,
        }),
      });
      const data: AnalysisResult = await res.json();
      setResult(data);
      setStage("results");
    } catch {
      addAIMessage("Analysis failed. Please refresh and try again.");
      setStage("chatting");
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  function handleFileSelect(base64: string, mimeType: string, fileName: string) {
    setFileData({ base64, mimeType, fileName });
    setShowUpload(false);
    addAIMessage(
      language === "english"
        ? `Got your image (${fileName})! Can you describe what you're experiencing along with this image?`
        : language === "hindi"
        ? `आपकी तस्वीर मिल गई (${fileName})! क्या आप बता सकते हैं कि इस तस्वीर के साथ आप क्या महसूस कर रहे हैं?`
        : `Aapki image mil gayi (${fileName})! Kya aap bata sakte hain is image ke saath aapko kya feel ho raha hai?`
    );
  }

  const risk = result ? riskStyle[result.riskAssessment?.level] || riskStyle.Low : null;

  return (
    <div className="flex flex-col h-[calc(100vh-73px)] max-w-3xl mx-auto px-4">

      {/* Language Selection */}
      {stage === "language" && (
        <div className="flex flex-col items-center justify-center flex-1 gap-8">
          <div className="text-center">
            <div className="text-5xl mb-4">🌐</div>
            <h1 className="text-3xl font-bold text-white mb-2">VitalNode AI Doctor</h1>
            <p className="text-white/50">Choose your preferred language to continue</p>
          </div>
          <div className="grid gap-4 w-full max-w-sm">
            <button
              onClick={() => selectLanguage("english")}
              className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-5 text-left transition-all duration-300 hover:border-emerald-500/40 hover:bg-emerald-500/5 hover:-translate-y-0.5"
            >
              <div className="absolute top-0 left-0 right-0 h-px bg-emerald-500 opacity-0 transition-opacity group-hover:opacity-100" />
              <div className="text-2xl mb-1">🇬🇧</div>
              <div className="font-bold text-white">English</div>
              <div className="text-sm text-white/40">Full English conversation</div>
            </button>
            <button
              onClick={() => selectLanguage("hindi")}
              className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-5 text-left transition-all duration-300 hover:border-amber-500/40 hover:bg-amber-500/5 hover:-translate-y-0.5"
            >
              <div className="absolute top-0 left-0 right-0 h-px bg-amber-500 opacity-0 transition-opacity group-hover:opacity-100" />
              <div className="text-2xl mb-1">🇮🇳</div>
              <div className="font-bold text-white">हिंदी</div>
              <div className="text-sm text-white/40">पूरी बातचीत हिंदी में</div>
            </button>
            <button
              onClick={() => selectLanguage("hinglish")}
              className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-5 text-left transition-all duration-300 hover:border-purple-500/40 hover:bg-purple-500/5 hover:-translate-y-0.5"
            >
              <div className="absolute top-0 left-0 right-0 h-px bg-purple-500 opacity-0 transition-opacity group-hover:opacity-100" />
              <div className="text-2xl mb-1">🤝</div>
              <div className="font-bold text-white">Hinglish</div>
              <div className="text-sm text-white/40">Hindi + English mix (most natural)</div>
            </button>
          </div>
        </div>
      )}

      {/* Chat Interface */}
      {(stage === "chatting" || stage === "analyzing") && (
        <div className="flex flex-col flex-1 min-h-0">
          {/* Chat Header */}
          <div className="py-3 border-b border-white/10 flex items-center gap-3 shrink-0">
            <div className="h-9 w-9 rounded-full bg-violet-500/20 border border-violet-500/30 flex items-center justify-center text-lg">🤖</div>
            <div>
              <p className="font-semibold text-white text-sm">VitalNode AI Doctor</p>
              <p className="text-xs text-white/40">
                {stage === "analyzing" ? "Analyzing..." : "Online"} •{" "}
                {language === "english" ? "🇬🇧 English" : language === "hindi" ? "🇮🇳 Hindi" : "🤝 Hinglish"}
              </p>
            </div>
            <button
              onClick={() => { setStage("language"); setMessages([]); setFileData(null); setResult(null); }}
              className="ml-auto text-xs text-white/30 hover:text-white/60 transition-colors"
            >
              Change Language
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto py-4 space-y-4 min-h-0">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {msg.role === "ai" && (
                  <div className="h-8 w-8 rounded-full bg-violet-500/20 border border-violet-500/30 flex items-center justify-center text-sm shrink-0 mt-1">
                    🤖
                  </div>
                )}
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === "ai"
                      ? "bg-white/8 border border-white/10 text-white/90 rounded-tl-sm"
                      : "bg-violet-500/20 border border-violet-500/30 text-white rounded-tr-sm"
                  }`}
                >
                  {msg.content}
                </div>
                {msg.role === "user" && (
                  <div className="h-8 w-8 rounded-full bg-violet-500/30 flex items-center justify-center text-sm shrink-0 mt-1">
                    👤
                  </div>
                )}
              </div>
            ))}

            {/* Loading indicator */}
            {isLoading && (
              <div className="flex gap-3 justify-start">
                <div className="h-8 w-8 rounded-full bg-violet-500/20 border border-violet-500/30 flex items-center justify-center text-sm shrink-0">
                  🤖
                </div>
                <div className="bg-white/8 border border-white/10 rounded-2xl rounded-tl-sm px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <div className="h-2 w-2 bg-violet-400 rounded-full animate-bounce [animation-delay:0ms]" />
                    <div className="h-2 w-2 bg-violet-400 rounded-full animate-bounce [animation-delay:150ms]" />
                    <div className="h-2 w-2 bg-violet-400 rounded-full animate-bounce [animation-delay:300ms]" />
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* File upload (conditionally shown) */}
          {showUpload && !fileData && (
            <div className="mb-3 shrink-0">
              <FileUpload
                onFileSelect={handleFileSelect}
                label="Upload symptom image"
                description="Drag & drop or click — PNG, JPG, WEBP"
              />
            </div>
          )}

          {/* File attached indicator */}
          {fileData && (
            <div className="mb-2 flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-1.5 text-xs text-emerald-400">
                <span>📷</span>
                <span>{fileData.fileName}</span>
                <button
                  onClick={() => setFileData(null)}
                  className="text-white/30 hover:text-white/60 ml-1"
                >
                  ✕
                </button>
              </div>
            </div>
          )}

          {/* Input Bar */}
          {stage === "chatting" && (
            <div className="pb-4 shrink-0">
              <div className="flex gap-2 items-end rounded-2xl border border-white/10 bg-white/5 p-2">
                <button
                  onClick={() => setShowUpload(!showUpload)}
                  className="h-9 w-9 flex items-center justify-center rounded-xl text-white/40 hover:text-white/80 hover:bg-white/10 transition-all shrink-0"
                  title="Upload image"
                >
                  📷
                </button>
                <Textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    language === "english"
                      ? "Describe your symptoms..."
                      : language === "hindi"
                      ? "अपने लक्षण बताएं..."
                      : "Apne symptoms batao..."
                  }
                  className="flex-1 min-h-[40px] max-h-[120px] resize-none border-0 bg-transparent text-white placeholder:text-white/30 focus:ring-0 p-1.5 text-sm"
                  rows={1}
                />
                <button
                  onClick={sendMessage}
                  disabled={(!input.trim() && !fileData) || isLoading}
                  className="h-9 w-9 flex items-center justify-center rounded-xl bg-violet-500 text-white hover:bg-violet-400 transition-all disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                >
                  ➤
                </button>
              </div>
              <p className="text-xs text-white/20 text-center mt-2">
                Press Enter to send • Shift+Enter for new line
              </p>
            </div>
          )}

          {/* Analyzing State */}
          {stage === "analyzing" && (
            <div className="pb-4 shrink-0 text-center">
              <div className="inline-flex items-center gap-3 rounded-2xl border border-violet-500/20 bg-violet-500/10 px-6 py-4 text-sm text-white/70">
                <div className="h-5 w-5 rounded-full border-2 border-violet-400 border-t-transparent animate-spin" />
                Running AI pipeline: Detection → RAG (FDA + WHO + PDFs) → Synthesis
              </div>
            </div>
          )}
        </div>
      )}

      {/* Results */}
      {stage === "results" && result && risk && (
        <div className="flex-1 overflow-y-auto py-6 space-y-5">
          {/* Back button */}
          <button
            onClick={() => { setStage("language"); setMessages([]); setFileData(null); setResult(null); }}
            className="text-xs text-white/40 hover:text-white/70 flex items-center gap-1 transition-colors"
          >
            ← Start new conversation
          </button>

          {/* Diagnosis + Risk */}
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="rounded-2xl border border-purple-500/20 bg-purple-500/5 p-5">
              <p className="text-xs text-purple-400 font-semibold uppercase tracking-wider mb-2">🔬 Diagnosis</p>
              <h2 className="text-xl font-bold text-white mb-2">{result.diagnosis.primaryCondition}</h2>
              <div className="flex flex-wrap gap-2 mb-3">
                <Badge variant="secondary">{result.diagnosis.confidence} Confidence</Badge>
                <Badge variant="outline">{result.diagnosis.affectedSystem}</Badge>
              </div>
              <p className="text-sm text-white/60 leading-relaxed">{result.diagnosis.description}</p>
            </div>

            <div className={`rounded-2xl border ${risk.border} ${risk.bg} p-5`}>
              <p className={`text-xs font-semibold uppercase tracking-wider mb-2 ${risk.text}`}>⚡ Risk Level</p>
              <div className="flex items-center gap-3 mb-3">
                <span className="text-3xl">{risk.icon}</span>
                <h2 className={`text-xl font-bold ${risk.text}`}>{result.riskAssessment.level} Risk</h2>
              </div>
              <p className="text-sm text-white/60 mb-3">{result.riskAssessment.explanation}</p>
              <div className="flex flex-wrap gap-1.5">
                {result.riskAssessment.factors.map((f, i) => (
                  <Badge key={i} variant="outline" className="text-xs">{f}</Badge>
                ))}
              </div>
            </div>
          </div>

          {/* Historical Data */}
          <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-5">
            <p className="text-xs text-cyan-400 font-semibold uppercase tracking-wider mb-4">📊 Historical & Global Data (WHO + PDFs)</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { label: "Global Prevalence", value: result.historicalContext.globalPrevalence },
                { label: "India Data", value: result.historicalContext.regionalData },
                { label: "Trend", value: result.historicalContext.trend },
                { label: "Key Findings", value: result.historicalContext.notableFindings },
              ].map((item, i) => (
                <div key={i} className="rounded-xl bg-cyan-500/10 border border-cyan-500/15 p-3">
                  <p className="text-xs text-white/40 mb-1">{item.label}</p>
                  <p className="text-sm text-white/80">{item.value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Treatment */}
          <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-5">
            <p className="text-xs text-amber-400 font-semibold uppercase tracking-wider mb-4">💊 Treatment (FDA Data)</p>
            <div className="mb-4 flex items-center gap-3 rounded-xl bg-amber-500/10 border border-amber-500/15 p-3">
              <span className="text-xl">👨‍⚕️</span>
              <div>
                <p className="text-xs text-white/40">See a</p>
                <p className="font-bold text-white">{result.treatment.specialist}</p>
              </div>
            </div>
            {result.treatment.recommendedDrugs.length > 0 && (
              <div className="space-y-3 mb-4">
                {result.treatment.recommendedDrugs.map((drug, i) => (
                  <div key={i} className="rounded-xl bg-white/5 border border-white/10 p-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-white text-sm">{drug.name}</span>
                      <Badge variant="outline" className="text-xs">{drug.type}</Badge>
                    </div>
                    <p className="text-xs text-white/50 mb-2">{drug.usage}</p>
                    {drug.fdaWarnings && (
                      <p className="text-xs text-red-400/80">⚠️ {drug.fdaWarnings}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
            {result.treatment.nonDrugTreatments.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {result.treatment.nonDrugTreatments.map((t, i) => (
                  <span key={i} className="text-xs px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">{t}</span>
                ))}
              </div>
            )}
          </div>

          {/* Actions + Prevention */}
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-5">
              <p className="text-xs text-rose-400 font-semibold uppercase tracking-wider mb-3">⚡ Do This Now</p>
              <ul className="space-y-2">
                {result.immediateActions.map((a, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <span className="mt-0.5 h-5 w-5 flex items-center justify-center rounded-full bg-rose-400/20 text-xs font-bold text-rose-400 shrink-0">{i + 1}</span>
                    <span className="text-white/70">{a}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5">
              <p className="text-xs text-emerald-400 font-semibold uppercase tracking-wider mb-3">🛡️ Prevention</p>
              <ul className="space-y-2">
                {result.preventiveMeasures.map((m, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <span className="text-emerald-400 shrink-0">✓</span>
                    <span className="text-white/70">{m}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Disclaimer */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex flex-wrap gap-2 mb-2">
              {result.sources.map((s, i) => <Badge key={i} variant="outline" className="text-xs">{s}</Badge>)}
            </div>
            <p className="text-xs text-white/30 leading-relaxed">⚠️ {result.disclaimer}</p>
          </div>
        </div>
      )}
    </div>
  );
}
