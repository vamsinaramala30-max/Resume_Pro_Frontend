export default function Offline() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <div className="rounded-2xl border border-border bg-card shadow-card p-8 sm:p-10">
        <div className="font-mono text-xs text-primary-text">Offline</div>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-normal text-foreground">You are disconnected</h1>
        <p className="mt-3 text-sm sm:text-base text-muted leading-relaxed">
          Check your internet connection and try again.
        </p>
      </div>
    </div>
  )
}
