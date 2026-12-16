export default function PolicyTemplate({ title, effective, children }) {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-20">
      <div className="mx-auto max-w-4xl">
        <h1 className="font-display text-3xl sm:text-4xl font-normal text-foreground">{title}</h1>
        {effective ? <p className="mt-2 font-mono text-xs text-muted">Effective: {effective}</p> : null}
        <div className="mt-8 rounded-2xl border border-border bg-card shadow-card p-6 sm:p-8">
          <div className="prose prose-neutral dark:prose-invert max-w-none text-foreground">
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
