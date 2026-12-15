import React from 'react'

export default function RouteLoading() {
  return (
    <div className="min-h-[40vh] flex flex-col items-center justify-center gap-3 p-6" role="status" aria-live="polite">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      <div className="text-sm font-medium text-muted">Loading workspace…</div>
    </div>
  )
}

