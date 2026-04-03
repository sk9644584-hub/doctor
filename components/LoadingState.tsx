export default function LoadingState({ message = "Analyzing with AI..." }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-6 py-16">
      {/* Animated pulse rings */}
      <div className="relative flex h-20 w-20 items-center justify-center">
        <div className="absolute h-full w-full animate-ping rounded-full bg-emerald-400/20" />
        <div className="absolute h-14 w-14 animate-pulse rounded-full bg-emerald-400/30" />
        <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-cyan-400 text-lg">
          🧠
        </div>
      </div>

      <div className="text-center">
        <p className="text-lg font-semibold text-white">{message}</p>
        <p className="mt-1 text-sm text-white/50">
          This may take a few seconds...
        </p>
      </div>

      {/* Skeleton cards */}
      <div className="w-full max-w-md space-y-3">
        {[...Array(3)].map((_, i) => (
          <div
            key={i}
            className="h-12 animate-pulse rounded-xl bg-white/5"
            style={{ animationDelay: `${i * 200}ms` }}
          />
        ))}
      </div>
    </div>
  );
}
