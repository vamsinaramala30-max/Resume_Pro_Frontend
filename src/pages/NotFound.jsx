import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <div className="rounded-2xl border border-border bg-card shadow-card p-8 sm:p-10">
        <div className="font-mono text-xs text-primary-text">404</div>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-normal text-foreground">Page not found</h1>
        <p className="mt-3 text-sm sm:text-base text-muted leading-relaxed">
          The page you are looking for does not exist or has been moved.
        </p>
        <div className="mt-8 flex flex-col sm:flex-row gap-3">
          <Link
            to="/"
            className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover transition-colors text-center"
          >
            Go Home
          </Link>
          <Link
            to="/help-center"
            className="rounded-lg border border-border bg-surface px-5 py-2.5 text-sm font-medium text-foreground hover:bg-surface-hover transition-colors text-center"
          >
            Visit Help Center
          </Link>
        </div>
      </div>
    </div>
  )
}
