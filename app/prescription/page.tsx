"use client";

import { useState } from "react";
import FileUpload from "@/components/FileUpload";
import LoadingState from "@/components/LoadingState";
import { Badge } from "@/components/ui/badge";

interface Medication {
  name: string;
  dosage: string;
  frequency: string;
  timing: string;
  duration: string;
  notes: string;
}

interface PrescriptionResult {
  doctorName: string;
  patientName: string;
  date: string;
  medications: Medication[];
  generalInstructions: string;
  summary: string;
}

function generateICS(medications: Medication[]): string {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//VitalNode//Rx Scheduler//EN",
    "CALSCALE:GREGORIAN",
  ];

  const now = new Date();

  medications.forEach((med, index) => {
    // Parse duration to get number of days (default 7)
    const durationMatch = med.duration.match(/(\d+)/);
    const days = durationMatch ? parseInt(durationMatch[1]) : 7;

    // Parse frequency to determine times per day
    let timesPerDay = 1;
    const freqLower = med.frequency.toLowerCase();
    if (freqLower.includes("twice") || freqLower.includes("two") || freqLower.includes("bd")) {
      timesPerDay = 2;
    } else if (freqLower.includes("three") || freqLower.includes("tds") || freqLower.includes("tid")) {
      timesPerDay = 3;
    } else if (freqLower.includes("four") || freqLower.includes("qid")) {
      timesPerDay = 4;
    }

    const hours = [8, 14, 20, 23]; // Morning, Afternoon, Evening, Night

    for (let day = 0; day < days; day++) {
      for (let t = 0; t < timesPerDay; t++) {
        const eventDate = new Date(now);
        eventDate.setDate(eventDate.getDate() + day);
        eventDate.setHours(hours[t], 0, 0, 0);

        const dtStart = eventDate
          .toISOString()
          .replace(/[-:]/g, "")
          .replace(/\.\d{3}/, "");
        const dtEnd = new Date(eventDate.getTime() + 15 * 60000)
          .toISOString()
          .replace(/[-:]/g, "")
          .replace(/\.\d{3}/, "");

        lines.push("BEGIN:VEVENT");
        lines.push(`UID:vitalnode-${index}-${day}-${t}@rx`);
        lines.push(`DTSTART:${dtStart}`);
        lines.push(`DTEND:${dtEnd}`);
        lines.push(`SUMMARY:💊 Take ${med.name} (${med.dosage})`);
        lines.push(
          `DESCRIPTION:Medicine: ${med.name}\\nDosage: ${med.dosage}\\nTiming: ${med.timing}\\n${med.notes ? "Notes: " + med.notes : ""}`
        );
        lines.push("BEGIN:VALARM");
        lines.push("TRIGGER:-PT5M");
        lines.push("ACTION:DISPLAY");
        lines.push(`DESCRIPTION:Time to take ${med.name} (${med.dosage})`);
        lines.push("END:VALARM");
        lines.push("END:VEVENT");
      }
    }
  });

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

function downloadICS(medications: Medication[]) {
  const icsContent = generateICS(medications);
  const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "medication_schedule.ics";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function PrescriptionPage() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PrescriptionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileSelect = async (
    fileBase64: string,
    mimeType: string,
    fileName: string
  ) => {
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/analyze/prescription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileBase64, mimeType, fileName }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to analyze prescription");
      }

      const data: PrescriptionResult = await res.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <span className="text-3xl">💊</span>
          <h1 className="text-3xl font-bold text-white">Rx Scheduler</h1>
        </div>
        <p className="text-white/60 text-lg">
          Upload your doctor&apos;s prescription to extract medicines and generate
          a reminder schedule.
        </p>
      </div>

      {/* Upload */}
      <FileUpload
        onFileSelect={handleFileSelect}
        acceptTypes={{
          "image/png": [".png"],
          "image/jpeg": [".jpg", ".jpeg"],
          "image/webp": [".webp"],
        }}
        label="Upload your prescription"
        description="Supports PNG, JPG — works with handwritten prescriptions too"
      />

      {/* Loading */}
      {loading && (
        <div className="mt-8">
          <LoadingState message="Reading your prescription..." />
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="mt-8 rounded-2xl border border-red-500/30 bg-red-500/10 p-6">
          <p className="text-red-400 font-medium">⚠️ {error}</p>
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="mt-8 space-y-6 animate-in fade-in duration-500">
          {/* Summary */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur">
            <div className="flex flex-wrap items-center gap-3 mb-3">
              {result.doctorName !== "Not specified" && (
                <Badge variant="secondary">Dr. {result.doctorName}</Badge>
              )}
              {result.date !== "Not specified" && (
                <Badge variant="outline">{result.date}</Badge>
              )}
            </div>
            <p className="text-white/80 leading-relaxed">{result.summary}</p>
          </div>

          {/* Medications Table */}
          <div className="rounded-2xl border border-purple-500/20 bg-purple-500/5 p-6">
            <h2 className="text-xl font-bold text-purple-400 mb-4 flex items-center gap-2">
              💊 Medications
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-white/50">
                      Medicine
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-white/50">
                      Dosage
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-white/50">
                      Frequency
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-white/50">
                      Timing
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-white/50">
                      Duration
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {result.medications.map((med, i) => (
                    <tr
                      key={i}
                      className="border-b border-white/5 transition-colors hover:bg-white/5"
                    >
                      <td className="px-4 py-3 font-medium text-white">
                        {med.name}
                      </td>
                      <td className="px-4 py-3 text-sm text-white/70">
                        {med.dosage}
                      </td>
                      <td className="px-4 py-3 text-sm text-white/70">
                        {med.frequency}
                      </td>
                      <td className="px-4 py-3 text-sm text-white/70">
                        {med.timing}
                      </td>
                      <td className="px-4 py-3 text-sm text-white/70">
                        {med.duration}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {result.medications.some((m) => m.notes) && (
              <div className="mt-4 space-y-2">
                {result.medications
                  .filter((m) => m.notes)
                  .map((m, i) => (
                    <p key={i} className="text-xs text-white/40">
                      📝 <span className="text-white/60">{m.name}:</span>{" "}
                      {m.notes}
                    </p>
                  ))}
              </div>
            )}
          </div>

          {/* General Instructions */}
          {result.generalInstructions && (
            <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-6">
              <h2 className="text-xl font-bold text-amber-400 mb-3 flex items-center gap-2">
                📝 General Instructions
              </h2>
              <p className="text-white/70 leading-relaxed">
                {result.generalInstructions}
              </p>
            </div>
          )}

          {/* Download ICS Button */}
          <button
            onClick={() => downloadICS(result.medications)}
            className="w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-8 py-4 text-lg font-bold text-black transition-all duration-300 hover:shadow-lg hover:shadow-emerald-500/25 hover:scale-[1.02] active:scale-[0.98]"
          >
            📅 Download Medication Schedule (.ics)
          </button>
        </div>
      )}
    </div>
  );
}
