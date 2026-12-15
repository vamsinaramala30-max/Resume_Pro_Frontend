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

export default function CareerWorkspaceNav({ migrationRequired = false }) {
  const location = useLocation();

  return (
    <div className="mb-6 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-black uppercase tracking-widest text-primary">
            Career Workspace
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
            Career Hub &amp; Application Studio
          </h1>
        </div>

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
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted hover:text-foreground hover:bg-surface-hover'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {migrationRequired && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-foreground">Database migration pending:</span>{' '}
            Run <code className="font-mono text-primary">006_phase5_career_workspace.sql</code> in Supabase SQL Editor and create the private{' '}
            <code className="font-mono text-primary">career-documents</code> storage bucket to enable cloud persistence for Phase 5 workspace data.
          </div>
        </div>
      )}
    </div>
  );
}
