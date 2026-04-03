"use client";

import { useState, useRef, useEffect } from "react";
import FileUpload from "@/components/FileUpload";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";

type Language = "english" | "hindi" | "hinglish";
type Mode = "upload" | "chat";
type Stage = "language" | "mode" | "upload_ready" | "chatting" | "analyzing" | "results";

interface Message { role: "user" | "ai"; content: string }

interface RedFlag { testName: string; value: string; normalRange: string; explanation: string }
interface NormalResult { testName: string; value: string; explanation: string }
interface RAGMedication { name: string; usage: string; fdaNote: string }
interface RAGEnrichment {
  conditionsIdentified: string[];
  globalContext: string;
  indianContext: string;
  relatedMedications: RAGMedication[];
  lifestyleRecommendations: string[];
  additionalRisk: string;
}
interface ReportResult {
  patientName: string; reportType: string; date: string;
  redFlags: RedFlag[]; normalResults: NormalResult[];
  doctorQuestions: string[]; summary: string;
  ragEnrichment?: RAGEnrichment;
}

const greetings: Record<Language, string> = {
  english: "Hello! I'm your Report Decoder. How would you like to share your medical report?\n\n**Option 1: Upload** — Upload a PDF or photo of your report and I'll analyze it instantly.\n**Option 2: Chat** — Tell me your test values one by one and I'll decode them for you.",
  hindi: "नमस्ते! मैं आपका Report Decoder हूँ। आप अपनी medical report कैसे शेयर करना चाहेंगे?\n\n**विकल्प 1: अपलोड** — अपनी report की PDF या फोटो अपलोड करें, मैं तुरंत analyze करूँगा।\n**विकल्प 2: Chat** — एक-एक करके अपने test values बताएं, मैं समझा दूँगा।",
  hinglish: "Hello! Main aapka Report Decoder hoon. Aap apni medical report kaise share karna chahenge?\n\n**Option 1: Upload** — Report ki PDF ya photo upload karo, main turant analyze kar doonga.\n**Option 2: Chat** — Ek-ek karke test values batao, main decode kar doonga.",
};

const labels: Record<Language, Record<string, string>> = {
  english: { upload: "Upload My Report", chat: "Enter Values Manually", placeholder: "Type your answer...", send: "Send", changeMode: "Change Mode", changeLang: "Change Language", analyzing: "Decoding your report...", newSession: "← Start over" },
  hindi: { upload: "Report अपलोड करें", chat: "Values मैन्युअल दर्ज करें", placeholder: "अपना जवाब लिखें...", send: "भेजें", changeMode: "Mode बदलें", changeLang: "भाषा बदलें", analyzing: "आपकी report decode हो रही है...", newSession: "← फिर से शुरू करें" },
  hinglish: { upload: "Report Upload Karo", chat: "Values Manually Batao", placeholder: "Apna jawab likhein...", send: "Bhejo", changeMode: "Mode Badlo", changeLang: "Language Badlo", analyzing: "Aapki report decode ho rahi hai...", newSession: "← Phir se shuru karo" },
};

export default function ReportPage() {
  const [stage, setStage] = useState<Stage>("language");
  const [language, setLanguage] = useState<Language>("english");
  const [mode, setMode] = useState<Mode>("upload");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [fileData, setFileData] = useState<{ base64: string; mimeType: string; fileName: string } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<ReportResult | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, stage]);

  function reset() { setStage("language"); setMessages([]); setFileData(null); setResult(null); setInput(""); }
  function addAI(content: string) { setMessages(p => [...p, { role: "ai", content }]); }
  function addUser(content: string) { setMessages(p => [...p, { role: "user", content }]); }

  const L = labels[language];

  function selectLanguage(lang: Language) {
    setLanguage(lang);
    setStage("mode");
    setMessages([{ role: "ai", content: greetings[lang] }]);
  }

  function selectMode(m: Mode) {
    setMode(m);
    if (m === "upload") {
      setStage("upload_ready");
      addUser(labels[language].upload);
      addAI(
        language === "english" ? "Perfect! Upload your lab report below (PDF, PNG, or JPG). I'll decode it right away."
        : language === "hindi" ? "बढ़िया! नीचे अपनी lab report अपलोड करें (PDF, PNG, या JPG)। मैं तुरंत decode करूँगा।"
        : "Bilkul! Neeche apni lab report upload karo (PDF, PNG, ya JPG). Main turant decode kar doonga."
      );
    } else {
      setStage("chatting");
      addUser(labels[language].chat);
      const firstQ = language === "english"
        ? "Great! Let's start. What type of test was done? (e.g., CBC - Complete Blood Count, Blood Sugar, Thyroid, Lipid Profile, LFT, KFT...)"
        : language === "hindi"
        ? "अच्छा! चलिए शुरू करते हैं। कौन सा test हुआ था? (जैसे CBC, Blood Sugar, Thyroid, Lipid Profile...)"
        : "Achha! Chalte hain. Kaunsa test hua tha? (jaise CBC, Blood Sugar, Thyroid, Lipid Profile, LFT...)";
      addAI(firstQ);
    }
  }

  async function handleFileUpload(base64: string, mimeType: string, fileName: string) {
    setFileData({ base64, mimeType, fileName });
    setIsLoading(true);
    addUser(`📄 Uploaded: ${fileName}`);
    addAI(
      language === "english" ? "Got it! Analyzing your report now..."
      : language === "hindi" ? "मिल गया! आपकी report analyze हो रही है..."
      : "Mil gaya! Aapki report analyze ho rahi hai..."
    );
    setStage("analyzing");

    try {
      const res = await fetch("/api/chat/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "analyze_file", language, fileBase64: base64, mimeType, fileName }),
      });
      const data: ReportResult = await res.json();
      setResult(data);
      setStage("results");
    } catch {
      addAI("Analysis failed. Please try again.");
      setStage("upload_ready");
    } finally {
      setIsLoading(false);
    }
  }

  async function sendMessage() {
    if (!input.trim()) return;
    const text = input.trim();
    setInput("");
    addUser(text);
    setIsLoading(true);

    const history = [...messages, { role: "user" as const, content: text }];

    try {
      const res = await fetch("/api/chat/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "chat", language, messages: history }),
      });
      const data = await res.json();

      if (data.isReady) {
        addAI(language === "english" ? "Got it! Analyzing everything now..."
          : language === "hindi" ? "सब मिल गया! अब analyze हो रहा है..."
          : "Sab mil gaya! Ab analyze ho raha hai...");
        setStage("analyzing");
        const res2 = await fetch("/api/chat/report", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "analyze_text", language, collectedData: data.collectedData, conversationHistory: history }),
        });
        const result2: ReportResult = await res2.json();
        setResult(result2);
        setStage("results");
      } else {
        addAI(data.message);
      }
    } catch {
      addAI("Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-73px)] max-w-3xl mx-auto px-4">

      {/* Language Selection */}
      {stage === "language" && (
        <div className="flex flex-col items-center justify-center flex-1 gap-8">
          <div className="text-center">
            <div className="text-5xl mb-4">📋</div>
            <h1 className="text-3xl font-bold text-white mb-2">Report Decoder</h1>
            <p className="text-white/50">Choose your preferred language</p>
          </div>
          <div className="grid gap-4 w-full max-w-sm">
            {(["english", "hindi", "hinglish"] as Language[]).map((lang) => (
              <button key={lang} onClick={() => selectLanguage(lang)}
                className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-5 text-left transition-all hover:border-rose-500/40 hover:bg-rose-500/5 hover:-translate-y-0.5">
                <div className="absolute top-0 left-0 right-0 h-px bg-rose-500 opacity-0 transition-opacity group-hover:opacity-100" />
                <div className="text-2xl mb-1">{lang === "english" ? "🇬🇧" : lang === "hindi" ? "🇮🇳" : "🤝"}</div>
                <div className="font-bold text-white capitalize">{lang === "hindi" ? "हिंदी" : lang}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Chat interface (mode selection + chatting + analyzing) */}
      {(stage === "mode" || stage === "upload_ready" || stage === "chatting" || stage === "analyzing") && (
        <div className="flex flex-col flex-1 min-h-0">
          {/* Header */}
          <div className="py-3 border-b border-white/10 flex items-center gap-3 shrink-0">
            <div className="h-9 w-9 rounded-full bg-rose-500/20 border border-rose-500/30 flex items-center justify-center text-lg">📋</div>
            <div>
              <p className="font-semibold text-white text-sm">Report Decoder</p>
              <p className="text-xs text-white/40">
                {stage === "analyzing" ? "Analyzing..." : mode === "upload" ? "Upload Mode" : "Chat Mode"} • {language === "english" ? "🇬🇧" : language === "hindi" ? "🇮🇳" : "🤝"}
              </p>
            </div>
            <button onClick={reset} className="ml-auto text-xs text-white/30 hover:text-white/60 transition-colors">{L.changeLang}</button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto py-4 space-y-4 min-h-0">
            {messages.map((msg, i) => (
              <div key={i} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                {msg.role === "ai" && (
                  <div className="h-8 w-8 rounded-full bg-rose-500/20 border border-rose-500/30 flex items-center justify-center text-sm shrink-0 mt-1">📋</div>
                )}
                <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === "ai"
                    ? "bg-white/8 border border-white/10 text-white/90 rounded-tl-sm"
                    : "bg-rose-500/20 border border-rose-500/30 text-white rounded-tr-sm"
                }`}>
                  {msg.content}
                </div>
                {msg.role === "user" && (
                  <div className="h-8 w-8 rounded-full bg-rose-500/30 flex items-center justify-center text-sm shrink-0 mt-1">👤</div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex gap-3 justify-start">
                <div className="h-8 w-8 rounded-full bg-rose-500/20 border border-rose-500/30 flex items-center justify-center text-sm shrink-0">📋</div>
                <div className="bg-white/8 border border-white/10 rounded-2xl rounded-tl-sm px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <div className="h-2 w-2 bg-rose-400 rounded-full animate-bounce [animation-delay:0ms]" />
                    <div className="h-2 w-2 bg-rose-400 rounded-full animate-bounce [animation-delay:150ms]" />
                    <div className="h-2 w-2 bg-rose-400 rounded-full animate-bounce [animation-delay:300ms]" />
                  </div>
                </div>
              </div>
            )}

            {/* Mode selection quick buttons */}
            {stage === "mode" && !isLoading && (
              <div className="grid gap-3 sm:grid-cols-2 pt-2">
                <button onClick={() => selectMode("upload")}
                  className="rounded-2xl border border-rose-500/25 bg-rose-500/5 p-4 text-left hover:bg-rose-500/10 hover:border-rose-500/40 transition-all">
                  <div className="text-2xl mb-2">📄</div>
                  <div className="font-bold text-white text-sm mb-1">{L.upload}</div>
                  <div className="text-xs text-white/40">PDF, PNG, JPG — instant analysis</div>
                </button>
                <button onClick={() => selectMode("chat")}
                  className="rounded-2xl border border-cyan-500/25 bg-cyan-500/5 p-4 text-left hover:bg-cyan-500/10 hover:border-cyan-500/40 transition-all">
                  <div className="text-2xl mb-2">💬</div>
                  <div className="font-bold text-white text-sm mb-1">{L.chat}</div>
                  <div className="text-xs text-white/40">Tell me your values one by one</div>
                </button>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Upload zone */}
          {stage === "upload_ready" && (
            <div className="mb-4 shrink-0">
              <FileUpload onFileSelect={handleFileUpload} label="Upload your lab report" description="PDF, PNG, JPG — drag & drop or click" />
            </div>
          )}

          {/* Text input for chat mode */}
          {stage === "chatting" && (
            <div className="pb-4 shrink-0">
              <div className="flex gap-2 items-end rounded-2xl border border-white/10 bg-white/5 p-2">
                <Textarea
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={L.placeholder}
                  className="flex-1 min-h-[40px] max-h-[120px] resize-none border-0 bg-transparent text-white placeholder:text-white/30 focus:ring-0 p-1.5 text-sm"
                  rows={1}
                />
                <button onClick={sendMessage} disabled={!input.trim() || isLoading}
                  className="h-9 w-9 flex items-center justify-center rounded-xl bg-rose-500 text-white hover:bg-rose-400 transition-all disabled:opacity-40 shrink-0">
                  ➤
                </button>
              </div>
              <p className="text-xs text-white/20 text-center mt-2">Press Enter to send</p>
            </div>
          )}

          {stage === "analyzing" && (
            <div className="pb-4 shrink-0 text-center">
              <div className="inline-flex items-center gap-3 rounded-2xl border border-rose-500/20 bg-rose-500/10 px-6 py-4 text-sm text-white/70">
                <div className="h-5 w-5 rounded-full border-2 border-rose-400 border-t-transparent animate-spin" />
                {L.analyzing}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Results */}
      {stage === "results" && result && (
        <div className="flex-1 overflow-y-auto py-6 space-y-5">
          <button onClick={reset} className="text-xs text-white/40 hover:text-white/70 flex items-center gap-1 transition-colors">{L.newSession}</button>

          {/* Summary */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <div className="flex flex-wrap gap-2 mb-3">
              <Badge variant="secondary">{result.reportType}</Badge>
              {result.date !== "Not specified" && <Badge variant="outline">{result.date}</Badge>}
              {result.patientName !== "Not specified" && <span className="text-xs text-white/40 self-center">Patient: {result.patientName}</span>}
            </div>
            <p className="text-sm text-white/80 leading-relaxed">{result.summary}</p>
          </div>

          {/* Red Flags */}
          {result.redFlags.length > 0 && (
            <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-5">
              <p className="text-sm font-bold text-red-400 mb-4">🔴 Red Flags — Needs Attention</p>
              <div className="space-y-3">
                {result.redFlags.map((flag, i) => (
                  <div key={i} className="rounded-xl bg-red-500/10 border border-red-500/20 p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold text-white text-sm">{flag.testName}</h3>
                      <div className="flex items-center gap-2">
                        <Badge variant="destructive" className="text-xs">{flag.value}</Badge>
                        <span className="text-xs text-white/40">Normal: {flag.normalRange}</span>
                      </div>
                    </div>
                    <p className="text-xs text-white/60">{flag.explanation}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Normal Results */}
          {result.normalResults.length > 0 && (
            <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5">
              <p className="text-sm font-bold text-emerald-400 mb-4">🟢 Normal Results</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {result.normalResults.map((item, i) => (
                  <div key={i} className="rounded-xl bg-emerald-500/10 border border-emerald-500/15 p-3">
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="font-medium text-white text-xs">{item.testName}</h3>
                      <span className="text-xs text-emerald-400">{item.value}</span>
                    </div>
                    <p className="text-xs text-white/50">{item.explanation}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* RAG Enrichment Section */}
          {result.ragEnrichment && (
            <div className="space-y-3">
              {/* Global + India Context */}
              <div className="rounded-2xl border border-violet-500/20 bg-violet-500/5 p-5">
                <p className="text-sm font-bold text-violet-400 mb-4">🌐 Research Context (FDA · WHO · PDF Knowledge)</p>
                {result.ragEnrichment.conditionsIdentified?.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-4">
                    {result.ragEnrichment.conditionsIdentified.map((c, i) => (
                      <Badge key={i} variant="secondary" className="text-xs">{c}</Badge>
                    ))}
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-violet-500/10 border border-violet-500/15 p-3">
                    <p className="text-xs text-white/40 mb-1">🌍 Global (WHO)</p>
                    <p className="text-xs text-white/70 leading-relaxed">{result.ragEnrichment.globalContext}</p>
                  </div>
                  <div className="rounded-xl bg-violet-500/10 border border-violet-500/15 p-3">
                    <p className="text-xs text-white/40 mb-1">🇮🇳 India (INDgov + WHO PDF)</p>
                    <p className="text-xs text-white/70 leading-relaxed">{result.ragEnrichment.indianContext}</p>
                  </div>
                  {result.ragEnrichment.additionalRisk && (
                    <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 sm:col-span-2">
                      <p className="text-xs text-amber-400 mb-1">⚠️ Additional Risk Notes</p>
                      <p className="text-xs text-white/70">{result.ragEnrichment.additionalRisk}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Related Medications from FDA */}
              {result.ragEnrichment.relatedMedications?.length > 0 && (
                <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-5">
                  <p className="text-sm font-bold text-amber-400 mb-3">💊 Related Medications (FDA Data)</p>
                  <div className="space-y-2">
                    {result.ragEnrichment.relatedMedications.map((med, i) => (
                      <div key={i} className="rounded-xl bg-amber-500/10 border border-amber-500/15 p-3">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-white text-sm">{med.name}</span>
                        </div>
                        <p className="text-xs text-white/50 mb-1">{med.usage}</p>
                        {med.fdaNote && <p className="text-xs text-red-400/80">⚠️ {med.fdaNote}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Lifestyle */}
              {result.ragEnrichment.lifestyleRecommendations?.length > 0 && (
                <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5">
                  <p className="text-sm font-bold text-emerald-400 mb-3">🥗 Lifestyle Recommendations</p>
                  <ul className="space-y-2">
                    {result.ragEnrichment.lifestyleRecommendations.map((r, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs">
                        <span className="text-emerald-400 shrink-0">✓</span>
                        <span className="text-white/70">{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {result.doctorQuestions.length > 0 && (
            <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-5">
              <p className="text-sm font-bold text-cyan-400 mb-4">❓ Ask Your Doctor</p>
              <ol className="space-y-3">
                {result.doctorQuestions.map((q, i) => (
                  <li key={i} className="flex items-start gap-3 rounded-xl bg-cyan-500/10 border border-cyan-500/15 p-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-400/20 text-xs font-bold text-cyan-400">{i + 1}</span>
                    <p className="text-sm text-white/80 leading-relaxed">{q}</p>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
