import { motion } from 'framer-motion'
import Breadcrumbs from '../components/Breadcrumbs.jsx'
import { useSeo, injectJsonLd } from '../lib/seo.js'
import { Users, ShieldCheck, Sparkles, FileText, LineChart } from 'lucide-react'

export default function About() {
  useSeo({
    title: 'About Resume PRO | AI Resume Builder',
    description:
      'Resume PRO is an AI-powered resume builder helping professionals create ATS-friendly resumes, cover letters, and career documents.',
    canonicalUrl: window.location?.href,
  })

  injectJsonLd('org-about', {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Resume PRO',
    url: window.location?.href,
    sameAs: ['https://www.linkedin.com', 'https://github.com', 'https://twitter.com'],
  })

  const breadcrumbs = [{ label: 'Home', to: '/' }, { label: 'About', to: '/about' }]

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-20">
      <div className="mx-auto max-w-7xl">
        <Breadcrumbs items={breadcrumbs} />

        <section className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-card">
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-elevated px-4 py-2 text-xs sm:text-sm text-foreground">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-primary-text" aria-hidden="true">✨</span>
              AI-powered resume building, made production-ready.
            </div>

            <h1 className="mt-6 text-3xl sm:text-5xl font-black tracking-tight text-foreground">
              Resume PRO helps you create documents that get noticed.
            </h1>
            <p className="mt-5 max-w-2xl text-base sm:text-lg leading-relaxed text-muted">
              Resume PRO is an AI-powered resume builder helping professionals create ATS-friendly resumes, cover letters, and career documents.
            </p>

            <div className="mt-10 grid gap-4 sm:grid-cols-3">
              {[
                { icon: Sparkles, title: 'ATS Optimization', desc: 'Format and keyword guidance designed for parsing.' },
                { icon: LineChart, title: 'Resume Analytics', desc: 'Get clarity on what’s strong and what’s missing.' },
                { icon: FileText, title: 'PDF Export', desc: 'Export polished documents with confidence.' },
              ].map((f) => (
                <motion.div key={f.title} whileHover={{ y: -6 }} className="rounded-3xl border border-border bg-surface-elevated p-6">
                  <f.icon className="h-7 w-7 text-primary-text" aria-hidden="true" />
                  <h3 className="mt-4 text-lg font-bold text-foreground">{f.title}</h3>
                  <p className="mt-2 text-muted leading-7 text-sm">{f.desc}</p>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </section>

        <section className="mt-10 grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-card">
            <div className="text-xs sm:text-sm uppercase tracking-[0.28em] text-primary-text font-black">Mission</div>
            <h2 className="mt-3 text-2xl sm:text-3xl font-black text-foreground">Help job seekers create professional resumes.</h2>
            <p className="mt-4 text-muted leading-relaxed">
              Help job seekers create professional resumes that improve interview success rates.
            </p>

            <div className="mt-8 flex items-center gap-3 text-foreground font-medium">
              <ShieldCheck className="h-5 w-5 text-primary-text" aria-hidden="true" />
              Privacy-first document handling.
            </div>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-card">
            <div className="text-xs sm:text-sm uppercase tracking-[0.28em] text-primary-text font-black">Vision</div>
            <h2 className="mt-3 text-2xl sm:text-3xl font-black text-foreground">Become trusted globally.</h2>
            <p className="mt-4 text-muted leading-relaxed">
              Become the most trusted resume-building platform globally.
            </p>

            <div className="mt-8 flex items-center gap-3 text-foreground font-medium">
              <Users className="h-5 w-5 text-primary-text" aria-hidden="true" />
              Built for real careers.
            </div>
          </div>
        </section>

        <section className="mt-10 rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-card">
          <div className="text-xs sm:text-sm uppercase tracking-[0.28em] text-primary-text font-black">Core Features</div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              'ATS Optimization',
              'AI Suggestions',
              'Resume Templates',
              'Cover Letter Builder',
              'PDF Export',
              'Resume Analytics',
            ].map((t) => (
              <div key={t} className="rounded-2xl border border-border bg-surface-elevated p-5 text-foreground">
                <div className="text-sm uppercase tracking-[0.2em] text-primary-text font-bold">✓</div>
                <div className="mt-2 font-bold text-foreground">{t}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-10 grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-card">
            <div className="text-xs sm:text-sm uppercase tracking-[0.28em] text-primary-text font-black">Timeline</div>
            <div className="mt-6 space-y-4">
              {[
                { year: '2024', text: 'Modern ATS-first workflow and premium templates.' },
                { year: '2025', text: 'AI suggestions for keywords, summaries, and impact bullets.' },
                { year: '2026', text: 'Analytics insights + scalable resume export and document tooling.' },
              ].map((item) => (
                <div key={item.year} className="rounded-2xl border border-border bg-surface-elevated p-5">
                  <div className="text-xs sm:text-sm uppercase tracking-[0.25em] text-primary-text font-black">{item.year}</div>
                  <div className="mt-2 font-bold text-foreground">{item.text}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-card">
            <div className="text-xs sm:text-sm uppercase tracking-[0.28em] text-primary-text font-black">Statistics</div>
            <div className="mt-6 grid grid-cols-2 gap-4">
              {[
                { value: '10K+', label: 'resumes created' },
                { value: '98%', label: 'client success rate' },
                { value: '3.8s', label: 'average build time' },
                { value: '100%', label: 'template export readability' },
              ].map((s) => (
                <div key={s.label} className="rounded-2xl border border-border bg-surface-elevated p-5 text-center">
                  <div className="text-2xl font-black text-foreground">{s.value}</div>
                  <div className="mt-2 text-[11px] uppercase tracking-[0.2em] text-muted">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-10 grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-card">
            <div className="text-xs sm:text-sm uppercase tracking-[0.28em] text-primary-text font-black">Company Values</div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {['Innovation', 'Privacy', 'Accessibility', 'Transparency', 'User Success'].map((v) => (
                <div key={v} className="rounded-2xl border border-border bg-surface-elevated p-5">
                  <div className="text-lg font-bold text-foreground">{v}</div>
                  <div className="mt-2 text-sm text-muted leading-relaxed">
                    Built into every interaction so your career journey stays simple and secure.
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-card">
            <div className="text-xs sm:text-sm uppercase tracking-[0.28em] text-primary-text font-black">Team</div>
            <h2 className="mt-3 text-2xl sm:text-3xl font-black text-foreground">Built for Real Careers</h2>
            <p className="mt-4 text-muted leading-relaxed">
              Engineering, design, and career-science specialists focused on helping candidates present verified experience clearly.
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {['Product Design', 'ATS Systems', 'AI Coaching', 'Cloud Security'].map((name) => (
                <div key={name} className="rounded-2xl border border-border bg-surface-elevated p-5">
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 rounded-2xl bg-primary/15 flex items-center justify-center text-primary-text font-black" aria-hidden="true">
                      {name.charAt(0)}
                    </div>
                    <div>
                      <div className="font-bold text-foreground">{name}</div>
                      <div className="text-xs text-muted">Core Discipline</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

