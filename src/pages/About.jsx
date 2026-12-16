import Breadcrumbs from '../components/Breadcrumbs.jsx'
import { useSeo, injectJsonLd } from '../lib/seo.js'
import { Users, ShieldCheck, Sparkles, FileText, LineChart, Check } from 'lucide-react'
import {
  EditorialReveal,
  RegistrationCorners,
  ScrollHairlineRule,
} from '../components/ui/MotionPrimitives.jsx'

export default function About() {
  const currentHref = typeof window !== 'undefined' ? window.location?.href : ''

  useSeo({
    title: 'About Resume PRO | Resume & Career Workspace',
    description:
      'Resume PRO helps candidates craft ATS-friendly resumes, cover letters, and role-ready career documents with deterministic A4 print fidelity.',
    canonicalUrl: currentHref,
  })

  injectJsonLd('org-about', {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Resume PRO',
    url: currentHref,
    sameAs: ['https://www.linkedin.com', 'https://github.com', 'https://twitter.com'],
  })

  const breadcrumbs = [{ label: 'Home', to: '/' }, { label: 'About', to: '/about' }]

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-20">
      <div className="mx-auto max-w-7xl space-y-12">
        <Breadcrumbs items={breadcrumbs} />

        <EditorialReveal className="relative rounded-2xl border border-border bg-card p-6 sm:p-10 shadow-card overflow-hidden">
          <RegistrationCorners className="hidden sm:block" />
          <div className="font-mono text-xs text-primary-text">
            Editorial Colophon · Resume PRO
          </div>

          <h1 className="mt-3 font-display text-3xl sm:text-5xl font-normal tracking-tight text-foreground max-w-4xl leading-[1.08]">
            Structured career documents designed for{' '}
            <em className="italic text-primary-text">clarity</em> and print fidelity
          </h1>
          <p className="mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-muted">
            Resume PRO is a focused resume and career workspace built to help candidates author ATS-readable resumes, cover letters, and targeted role materials without formatting friction.
          </p>

          <div className="mt-8 border-t border-border pt-6 grid gap-6 sm:grid-cols-3">
            {[
              { icon: Sparkles, title: 'ATS Optimization', desc: 'Format and keyword guidance designed for automated application parsers.' },
              { icon: LineChart, title: 'Resume Diagnostics', desc: 'Clear feedback on structural completeness and missing target-role terms.' },
              { icon: FileText, title: 'PDF & DOCX Export', desc: 'Export consistent A4 documents matched directly to your editor preview.' },
            ].map((f) => (
              <div key={f.title} className="space-y-2 border-t-2 border-t-primary/40 pt-4">
                <f.icon className="h-4 w-4 text-primary-text" aria-hidden="true" />
                <h2 className="text-base font-medium text-foreground">{f.title}</h2>
                <p className="text-muted leading-relaxed text-xs">{f.desc}</p>
              </div>
            ))}
          </div>
        </EditorialReveal>

        <ScrollHairlineRule label="PLATE 01 · PURPOSE & PHILOSOPHY" meta="PRINCIPLES" />

        <section className="grid gap-8 lg:grid-cols-2 items-stretch">
          <div className="border-l-2 border-primary pl-6 py-2 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="font-mono text-xs text-primary-text">01 · Purpose</div>
              <h2 className="font-display text-2xl sm:text-3xl font-normal text-foreground">
                Help candidates present real work clearly
              </h2>
              <p className="text-sm text-muted leading-relaxed">
                Many talented applicants get filtered out by broken multi-column templates or vague phrasing. Resume PRO keeps structure predictable while keeping editing effortless.
              </p>
            </div>
            <div className="flex items-center gap-2.5 text-sm text-foreground font-medium">
              <ShieldCheck className="h-4 w-4 text-primary-text" aria-hidden="true" />
              <span>Privacy-respecting document storage</span>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface/85 p-6 sm:p-8 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="font-mono text-xs text-primary-text">02 · Approach</div>
              <h2 className="font-display text-2xl sm:text-3xl font-normal text-foreground">
                Truthful rewriting over inflated fluff
              </h2>
              <p className="text-sm text-muted leading-relaxed">
                Every template, ATS check, and writing prompt encourages concrete scope and genuine experience rather than keyword stuffing.
              </p>
            </div>
            <div className="flex items-center gap-2.5 text-sm text-foreground font-medium">
              <Users className="h-4 w-4 text-primary-text" aria-hidden="true" />
              <span>Built for students through staff leadership</span>
            </div>
          </div>
        </section>

        <ScrollHairlineRule label="PLATE 02 · ARCHITECTURE & SPECS" meta="SYSTEM" />

        <section className="grid gap-10 lg:grid-cols-12 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="font-mono text-xs text-primary-text">Platform Scope &amp; Evolution</div>
            <div className="border-y border-border divide-y divide-border">
              {[
                { num: '01', name: 'ATS-safe A4 typography', detail: 'Fixed-margin HTML/CSS print pipeline engineered for consistent PDF/DOCX geometry.' },
                { num: '02', name: 'Targeted bullet coaching', detail: 'AI assistance for summaries, bullet clarity, and job description alignment.' },
                { num: '03', name: 'Live fixed-ratio previews', detail: 'Real-time pagination preview prevents awkward orphan breaks before exporting.' },
                { num: '04', name: 'Career workspace ledger', detail: 'Role onboarding, skill checks, job tracking, and cloud version snapshots.' },
              ].map((row) => (
                <div key={row.num} className="py-3.5 flex items-start gap-3">
                  <span className="font-mono text-xs text-primary-text tabular-nums mt-0.5 shrink-0">
                    {row.num}
                  </span>
                  <div>
                    <div className="text-sm font-medium text-foreground">{row.name}</div>
                    <p className="text-xs text-muted mt-0.5 leading-relaxed">{row.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-border bg-card p-6 shadow-card space-y-5">
              <div className="font-mono text-xs text-primary-text">Workspace Specifications</div>
              <div className="grid grid-cols-2 gap-4 border-t border-border pt-4">
                {[
                  { value: '9', label: 'A4 Templates' },
                  { value: 'PDF / DOCX', label: 'Export Formats' },
                  { value: 'Live A4', label: 'Split-Screen Preview' },
                  { value: 'Role Tracks', label: 'Targeted Checks' },
                ].map((s) => (
                  <div key={s.label}>
                    <div className="font-display text-2xl font-normal text-foreground tabular-nums">{s.value}</div>
                    <div className="mt-0.5 text-xs text-muted">{s.label}</div>
                  </div>
                ))}
              </div>
              <div className="border-t border-border pt-4 space-y-2">
                <div className="font-mono text-[11px] uppercase tracking-wider text-muted">Craft Pillars</div>
                <div className="grid grid-cols-2 gap-2 text-xs text-foreground">
                  {['Editorial Design', 'ATS Parsing', 'AI Restraint', 'Cloud Sync'].map((pillar) => (
                    <div key={pillar} className="flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 text-primary-text shrink-0" aria-hidden="true" />
                      <span>{pillar}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
