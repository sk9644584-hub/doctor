import Link from "next/link";

const features = [
  {
    icon: "🔬",
    title: "Disease Detection",
    description:
      "Upload an image or describe symptoms — AI detects diseases using a 3-layer pipeline enriched with FDA, WHO, and government health data.",
    href: "/disease",
    gradient: "from-violet-500 to-fuchsia-500",
    glow: "shadow-violet-500/20",
  },
  {
    icon: "📋",
    title: "Report Decoder",
    description:
      "Upload your medical lab report and get a simple, easy-to-understand breakdown. Red flags, normal results, and questions to ask your doctor.",
    href: "/report",
    gradient: "from-rose-500 to-orange-500",
    glow: "shadow-rose-500/20",
  },
  {
    icon: "💊",
    title: "Rx Scheduler",
    description:
      "Snap a photo of your prescription — even handwritten ones. Get a clear medication schedule with downloadable calendar reminders.",
    href: "/prescription",
    gradient: "from-purple-500 to-pink-500",
    glow: "shadow-purple-500/20",
  },
  {
    icon: "🩺",
    title: "Symptom Triage",
    description:
      "Describe your symptoms in plain English. Get severity assessment, possible conditions, and which specialist to consult.",
    href: "/symptoms",
    gradient: "from-emerald-500 to-cyan-500",
    glow: "shadow-emerald-500/20",
  },
];

export default function Home() {
  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden px-6 py-24 sm:py-32">
        {/* Gradient orbs background */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-40 -right-40 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl" />
          <div className="absolute -bottom-40 -left-40 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-64 w-64 rounded-full bg-purple-500/5 blur-3xl" />
        </div>

        <div className="relative mx-auto max-w-4xl text-center">
          {/* Title */}
          <h1 className="text-5xl font-bold tracking-tight text-white sm:text-7xl">
            Your Medical Data,{" "}
            <span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
              Simplified.
            </span>
          </h1>

          {/* Subtitle */}
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-white/60 sm:text-xl">
            VitalNode translates complex lab reports, prescriptions, and symptoms
            into clear, actionable guidance using advanced AI — so you walk into
            your doctor&apos;s office prepared.
          </p>

          {/* CTA Buttons */}
          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link
              href="/report"
              className="rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-8 py-4 text-lg font-bold text-black transition-all duration-300 hover:shadow-xl hover:shadow-emerald-500/25 hover:scale-105 active:scale-95"
            >
              Try Report Decoder →
            </Link>
            <Link
              href="/symptoms"
              className="rounded-2xl border border-white/15 bg-white/5 px-8 py-4 text-lg font-medium text-white backdrop-blur transition-all duration-300 hover:bg-white/10 hover:border-white/25"
            >
              Check Symptoms
            </Link>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="px-6 pb-24">
        <div className="mx-auto max-w-6xl">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-bold text-white sm:text-4xl">
              Four Powerful Tools, One Platform
            </h2>
            <p className="mt-3 text-white/50">
              Upload, analyze, and understand — in seconds.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <Link
                key={feature.href}
                href={feature.href}
                className={`group relative rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur transition-all duration-500 hover:border-white/20 hover:bg-white/10 hover:shadow-2xl hover:${feature.glow} hover:-translate-y-1`}
              >
                {/* Gradient accent line */}
                <div
                  className={`absolute top-0 left-6 right-6 h-px bg-gradient-to-r ${feature.gradient} opacity-0 transition-opacity group-hover:opacity-100`}
                />

                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-3xl transition-transform group-hover:scale-110">
                  {feature.icon}
                </div>
                <h3 className="mb-2 text-xl font-bold text-white">
                  {feature.title}
                </h3>
                <p className="text-sm leading-relaxed text-white/50">
                  {feature.description}
                </p>
                <div className="mt-6 flex items-center gap-2 text-sm font-medium text-white/40 transition-colors group-hover:text-white/80">
                  Get started
                  <span className="transition-transform group-hover:translate-x-1">
                    →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Disclaimer */}
      <section className="border-t border-white/5 px-6 py-8">
        <div className="mx-auto max-w-4xl text-center">
          <p className="text-xs text-white/30 leading-relaxed">
            ⚠️ VitalNode is an AI-powered educational tool and does NOT provide
            medical diagnosis or treatment advice. Always consult a qualified
            healthcare professional for medical decisions. This tool is designed
            to help you better understand your medical data and prepare for
            doctor visits.
          </p>
        </div>
      </section>
    </div>
  );
}
