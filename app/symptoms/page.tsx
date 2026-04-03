"use client";

import { useState } from "react";
import LoadingState from "@/components/LoadingState";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";

interface PossibleCondition {
  name: string;
  likelihood: string;
  description: string;
}

interface SymptomResult {
  severity: "Low" | "Medium" | "High" | "Emergency";
  severityExplanation: string;
  possibleConditions: PossibleCondition[];
  recommendedSpecialist: {
    type: string;
    reason: string;
  };
  immediateActions: string[];
  disclaimer: string;
}

const severityConfig: Record<
  string,
  { color: string; bg: string; border: string; icon: string }
> = {
  Low: {
    color: "text-emerald-400",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/20",
    icon: "🟢",
  },
  Medium: {
    color: "text-amber-400",
    bg: "bg-amber-500/10",
    border: "border-amber-500/20",
    icon: "🟡",
  },
  High: {
    color: "text-orange-400",
    bg: "bg-orange-500/10",
    border: "border-orange-500/20",
    icon: "🟠",
  },
  Emergency: {
    color: "text-red-400",
    bg: "bg-red-500/10",
    border: "border-red-500/20",
    icon: "🔴",
  },
};

export default function SymptomsPage() {
  const [symptoms, setSymptoms] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SymptomResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = async () => {
    if (!symptoms.trim()) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/analyze/symptoms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symptoms: symptoms.trim() }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to analyze symptoms");
      }

      const data: SymptomResult = await res.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const sevConfig = result
    ? severityConfig[result.severity] || severityConfig.Low
    : null;

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <span className="text-3xl">🩺</span>
          <h1 className="text-3xl font-bold text-white">
            Smart Symptom Triage
          </h1>
        </div>
        <p className="text-white/60 text-lg">
          Describe your symptoms and get guidance on which specialist to consult.
        </p>
      </div>

      {/* Input */}
      <div className="space-y-4">
        <Textarea
          placeholder="Describe your symptoms in detail... (e.g., 'I've had a persistent headache for 3 days, along with sensitivity to light and mild nausea')"
          value={symptoms}
          onChange={(e) => setSymptoms(e.target.value)}
          className="min-h-[140px] resize-none rounded-2xl border-white/10 bg-white/5 text-white placeholder:text-white/30 focus:border-emerald-400/50 focus:ring-emerald-400/20"
          rows={5}
        />
        <button
          onClick={handleAnalyze}
          disabled={!symptoms.trim() || loading}
          className="w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-8 py-4 text-lg font-bold text-black transition-all duration-300 hover:shadow-lg hover:shadow-emerald-500/25 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 disabled:hover:shadow-none"
        >
          {loading ? "Analyzing..." : "🔍 Analyze Symptoms"}
        </button>
      </div>

      {/* Loading */}
      {loading && (
        <div className="mt-8">
          <LoadingState message="Evaluating your symptoms..." />
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="mt-8 rounded-2xl border border-red-500/30 bg-red-500/10 p-6">
          <p className="text-red-400 font-medium">⚠️ {error}</p>
        </div>
      )}

      {/* Results */}
      {result && sevConfig && (
        <div className="mt-8 space-y-6 animate-in fade-in duration-500">
          {/* Severity Card */}
          <div
            className={`rounded-2xl border ${sevConfig.border} ${sevConfig.bg} p-6`}
          >
            <div className="flex items-center gap-4 mb-3">
              <span className="text-4xl">{sevConfig.icon}</span>
              <div>
                <h2 className={`text-2xl font-bold ${sevConfig.color}`}>
                  {result.severity} Severity
                </h2>
                <p className="text-sm text-white/60">
                  {result.severityExplanation}
                </p>
              </div>
            </div>
          </div>

          {/* Recommended Specialist */}
          <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-6">
            <h2 className="text-xl font-bold text-cyan-400 mb-3 flex items-center gap-2">
              👨‍⚕️ Recommended Specialist
            </h2>
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-cyan-400/20 text-2xl">
                🏥
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">
                  {result.recommendedSpecialist.type}
                </h3>
                <p className="text-sm text-white/60">
                  {result.recommendedSpecialist.reason}
                </p>
              </div>
            </div>
          </div>

          {/* Possible Conditions */}
          <div className="rounded-2xl border border-purple-500/20 bg-purple-500/5 p-6">
            <h2 className="text-xl font-bold text-purple-400 mb-4 flex items-center gap-2">
              🔬 Possible Conditions
            </h2>
            <div className="space-y-3">
              {result.possibleConditions.map((condition, i) => (
                <div
                  key={i}
                  className="rounded-xl bg-purple-500/10 border border-purple-500/15 p-4"
                >
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-semibold text-white">
                      {condition.name}
                    </h3>
                    <Badge
                      variant={
                        condition.likelihood === "Likely"
                          ? "default"
                          : "secondary"
                      }
                    >
                      {condition.likelihood}
                    </Badge>
                  </div>
                  <p className="text-sm text-white/60">
                    {condition.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Immediate Actions */}
          {result.immediateActions.length > 0 && (
            <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-6">
              <h2 className="text-xl font-bold text-amber-400 mb-4 flex items-center gap-2">
                ⚡ Immediate Actions
              </h2>
              <ul className="space-y-3">
                {result.immediateActions.map((action, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-3 text-white/70"
                  >
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400/20 text-xs font-bold text-amber-400">
                      {i + 1}
                    </span>
                    <span className="text-sm leading-relaxed">{action}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Disclaimer */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs text-white/40 text-center leading-relaxed">
              ⚠️ {result.disclaimer}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
