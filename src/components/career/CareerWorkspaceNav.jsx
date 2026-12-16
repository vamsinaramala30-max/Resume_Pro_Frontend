import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderOpen,
  Briefcase,
  CalendarClock,
  Sparkles,
  UserCheck,
  AlertTriangle,
} from 'lucide-react';

const CAREER_TABS = [
  { to: '/career', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { to: '/career/documents', label: 'Documents', icon: FolderOpen },
  { to: '/career/jobs', label: 'Job Tracker', icon: Briefcase },
  { to: '/career/interviews', label: 'Interviews', icon: CalendarClock },
  { to: '/career/assistant', label: 'Job Assistant', icon: Sparkles },
  { to: '/career/profile', label: 'Career Profile', icon: UserCheck },
];

export default function CareerWorkspaceNav({
  migrationRequired = false,
  eyebrow = 'Career Workspace',
  title = 'Career Hub & Application Studio',
  description,
  primaryAction,
}) {
  const location = useLocation();

  return (
    <div className="mb-6 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-border/80 pb-5">
        <div className="space-y-1.5">
          <div className="text-xs font-bold uppercase tracking-widest text-primary-text">
            {eyebrow}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            {title}
          </h1>
          {description && (
            <p className="text-sm sm:text-base text-muted max-w-2xl leading-relaxed">
              {description}
            </p>
          )}
        </div>

        <div className="flex flex-col items-stretch lg:items-end gap-3">
          {primaryAction && <div className="shrink-0">{primaryAction}</div>}
          <nav
            aria-label="Career workspace sections"
            className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-card p-1.5 shadow-card"
          >
            {CAREER_TABS.map((tab) => {
              const active = tab.exact
                ? location.pathname === tab.to
                : location.pathname.startsWith(tab.to);
              const Icon = tab.icon;
              return (
                <Link
                  key={tab.to}
                  to={tab.to}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex min-h-[40px] items-center justify-center sm:justify-start gap-2 rounded-xl px-3 sm:px-3.5 py-2 text-xs font-bold whitespace-nowrap transition ${
                    active
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted hover:text-foreground hover:bg-surface-hover'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {migrationRequired && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3 text-xs text-foreground"
        >
          <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <span className="font-bold text-foreground">Database migration pending:</span>{' '}
            Run <code className="font-mono text-primary-text">006_phase5_career_workspace.sql</code> in Supabase SQL Editor and create the private{' '}
            <code className="font-mono text-primary-text">career-documents</code> storage bucket to enable cloud persistence for Phase 5 workspace data.
          </div>
        </div>
      )}
    </div>
  );
}
