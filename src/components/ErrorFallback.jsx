import { useLocation, Link } from 'react-router-dom'
import { isChunkLoadError } from '../lib/lazyWithRetry.js'

export default function ErrorFallback({ error, errorInfo, onRetry }) {
  const location = useLocation()

  const message = error?.message || 'Something went wrong.'
  const chunkError = isChunkLoadError(error)
  const hasRetry = typeof onRetry === 'function'

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <div className="rounded-2xl border border-border bg-card shadow-card p-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-11 h-11 rounded-full bg-error/10 flex items-center justify-center border border-error/20">
            <svg className="w-5 h-5 text-error" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <div>
            <h1 className="font-display text-2xl font-normal text-foreground">
              {chunkError ? 'Page update needed' : 'Something went wrong'}
            </h1>
            <p className="text-sm text-muted-foreground">
              {chunkError
                ? 'A newer version of Resume PRO may have been deployed or a page module failed to load.'
                : 'We encountered an unexpected error'}
            </p>
          </div>
        </div>

        <p className="mt-4 text-foreground/80 leading-7 break-all">{message}</p>

        {import.meta.env.DEV && errorInfo?.componentStack && (
          <details className="mt-4 text-xs text-muted-foreground">
            <summary className="cursor-pointer hover:text-foreground transition">Technical Details</summary>
            <pre className="mt-2 p-3 bg-surface-elevated rounded-xl overflow-x-auto whitespace-pre-wrap break-all border border-border">
              {errorInfo.componentStack}
            </pre>
          </details>
        )}

        <p className="mt-4 text-muted-foreground text-sm break-all">Location: {location.pathname}</p>

        <div className="mt-8 flex flex-col sm:flex-row gap-3">
          {chunkError ? (
            <button
              type="button"
              className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover transition-colors"
              onClick={() => window.location.reload()}
            >
              Reload Page
            </button>
          ) : hasRetry ? (
            <button
              type="button"
              className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover transition-colors"
              onClick={onRetry}
            >
              Try Again
            </button>
          ) : (
            <button
              type="button"
              className="rounded-2xl bg-primary px-6 py-3 font-bold text-primary-foreground shadow-elevation-2 hover:brightness-110 transition"
              onClick={() => window.location.reload()}
            >
              Refresh Page
            </button>
          )}
          <Link
            to="/"
            className="rounded-2xl border border-border bg-surface-elevated px-6 py-3 font-bold text-foreground hover:bg-surface-hover transition text-center"
          >
            Go to Home
          </Link>
        </div>
      </div>
    </div>
  )
}
