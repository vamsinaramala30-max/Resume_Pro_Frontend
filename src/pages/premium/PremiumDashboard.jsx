import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Crown, Sparkles, ShieldCheck, Target, Wand2, Settings, BarChart3, LayoutGrid, CreditCard } from 'lucide-react'
import { TEMPLATE_LIST, TEMPLATE_SAMPLES } from '../../lib/templateSamples.js'
import { readJSON, STORAGE_KEYS } from '../../lib/storage.js'
import { useAuth } from '../../lib/authStore.js'
import { apiGetMyResumes } from '../../lib/apiResume.js'
import { normalizeResumePayload } from '../../lib/resume/schemaV2.js'
import { calculateATSScore } from '../../lib/atsScore.js'

function Meter({ label, value, hint }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-sm font-medium text-foreground">{label}</div>
          {hint && <div className="text-xs text-muted mt-1">{hint}</div>}
        </div>
        <div className="text-primary-text font-mono font-medium tabular-nums text-xl">{value}%</div>
      </div>
      <div className="mt-4 h-1.5 bg-background border border-border rounded-full overflow-hidden">
        <div className="h-full bg-primary transition-[width] duration-300 ease-out" style={{ width: `${value}%` }} />
      </div>
    </div>
  )
}

function InfoCard({ icon: Icon, title, subtitle, children }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <div className="flex items-center gap-3">
        <Icon className="w-4 h-4 text-primary-text" />
        <div>
          <div className="text-sm font-medium text-foreground">{title}</div>
          {subtitle && <div className="text-xs text-muted mt-0.5">{subtitle}</div>}
        </div>
      </div>
      {children && <div className="mt-3.5">{children}</div>}
    </div>
  )
}

function loadLocalDraftV2() {
  const keys = [
    STORAGE_KEYS.resumeDraftWorkspace,
    STORAGE_KEYS.resumeDraftPremium,
    STORAGE_KEYS.resumeDraftNormal,
    STORAGE_KEYS.resume,
  ]
  for (const key of keys) {
    const raw = readJSON(key, null)
    if (raw && typeof raw === 'object') {
      return normalizeResumePayload(raw, raw.templateId || 'royal')
    }
  }
  return null
}

export default function PremiumDashboard() {
  const navigate = useNavigate()
  const { token, user } = useAuth()
  const [cloudResumes, setCloudResumes] = useState([])
  const [localDraft] = useState(() => loadLocalDraftV2())

  useEffect(() => {
    let active = true
    if (!token) return
    apiGetMyResumes({ token })
      .then((list) => {
        if (active && Array.isArray(list)) {
          setCloudResumes(list)
        }
      })
      .catch(() => {
        // Fall back gracefully to local draft metrics
      })
    return () => { active = false }
  }, [token])

  const activeResume = cloudResumes[0] || null
  const activePayload = useMemo(() => {
    if (activeResume?.payload) {
      return normalizeResumePayload(activeResume.payload, activeResume.templateId || 'royal')
    }
    return localDraft
  }, [activeResume, localDraft])

  const atsReport = useMemo(() => {
    if (!activePayload) return { total: 0, breakdown: {} }
    return calculateATSScore(activePayload)
  }, [activePayload])

  const completion = useMemo(() => {
    const d = activePayload
    if (!d) return 0
    const checks = [
      Boolean(d.basics?.fullName?.trim()),
      Boolean(d.basics?.email?.trim()),
      Boolean(d.basics?.phone?.trim()),
      Boolean(d.summary?.content?.trim()),
      Array.isArray(d.experience) && d.experience.length > 0,
      Array.isArray(d.projects) && d.projects.length > 0,
      Array.isArray(d.education) && d.education.length > 0,
      Array.isArray(d.skills) && d.skills.some((g) => g.items?.length > 0),
    ]
    const done = checks.filter(Boolean).length
    return Math.round((done / checks.length) * 100)
  }, [activePayload])

  const strength = atsReport.total || 0
  const clarityScore = useMemo(() => {
    const summaryMax = atsReport.breakdown?.summary?.max || 15
    const contactMax = atsReport.breakdown?.contactInfo?.max || 15
    const summaryVal = atsReport.breakdown?.summary?.score || 0
    const contactVal = atsReport.breakdown?.contactInfo?.score || 0
    return Math.round(((summaryVal + contactVal) / (summaryMax + contactMax)) * 100)
  }, [atsReport])

  const impactScore = useMemo(() => {
    const expMax = atsReport.breakdown?.experience?.max || 25
    const projMax = atsReport.breakdown?.projects?.max || 15
    const expVal = atsReport.breakdown?.experience?.score || 0
    const projVal = atsReport.breakdown?.projects?.score || 0
    return Math.round(((expVal + projVal) / (expMax + projMax)) * 100)
  }, [atsReport])

  const founder = user?.isFounderLifetime || user?.entitlementTier === 'FOUNDER'
  const planName = founder
    ? 'Founder Premium · Lifetime'
    : user?.entitlementTier === 'PRO_YEARLY'
      ? 'Premium Yearly'
      : 'Premium Monthly'

  return (
    <div className="relative z-10 w-full">
      <section className="mb-6 flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <CreditCard className="h-4 w-4 text-primary-text" aria-hidden="true" />
            Subscription
          </div>
          <p className="mt-1 text-sm text-muted">
            {planName}
            {founder
              ? ' · Owner-only; no administrator privileges'
              : user?.subscriptionEndDate
                ? ` · Access through ${new Date(user.subscriptionEndDate).toLocaleDateString('en-IN')} · Does not auto-renew`
                : ''}
          </p>
        </div>
        <Link
          to="/settings"
          className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-hover"
        >
          Manage billing
        </Link>
      </section>

      <div
        className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-card p-6 sm:p-8 lg:p-10"
      >
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-8">
          <div className="flex-1">
            <div className="inline-flex items-center gap-2 font-mono text-xs text-primary-text">
              <Crown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pro Workspace Overview</span>
            </div>
            <h1 className="mt-3 font-display text-3xl sm:text-4xl font-normal tracking-tight text-foreground">
              Pro tools for your resume library
            </h1>
            <p className="mt-3 text-sm sm:text-base text-muted max-w-2xl leading-relaxed">
              AI scoring, ATS diagnostics, full template access, and version snapshots across your cloud workspace.
              {cloudResumes.length > 0 ? ` Tracking ${cloudResumes.length} cloud resume${cloudResumes.length === 1 ? '' : 's'}.` : ''}
            </p>

            <div className="mt-8 grid sm:grid-cols-2 gap-4">
              <Meter
                label="Section Completion"
                value={completion}
                hint={activeResume?.title ? `Latest: ${activeResume.title}` : 'Schema v2 coverage on your active draft'}
              />
              <Meter
                label="ATS Readiness Score"
                value={strength}
                hint="Weighted contact, summary, impact & skills score"
              />
            </div>
          </div>

          {/* Right sidebar info cards */}
          <div className="md:w-[320px]">
            <div className="grid gap-4">
              <InfoCard icon={LayoutGrid} title="All Templates" subtitle="9 A4 layouts unlocked">
                <p className="text-xs text-muted leading-relaxed">
                  Executive, Modern, Classic, Technical, Product, and Academic layouts ready for print and PDF export.
                </p>
              </InfoCard>

              <InfoCard icon={Sparkles} title="AI Resume Scoring" subtitle="Quality and clarity">
                <div className="grid grid-cols-2 gap-3">
                  <div className="text-xs rounded-xl bg-surface border border-border p-3">
                    <div className="font-mono font-medium text-primary-text tabular-nums">{clarityScore}%</div>
                    <div className="mt-1 text-muted">Clarity score</div>
                  </div>
                  <div className="text-xs rounded-xl bg-surface border border-border p-3">
                    <div className="font-mono font-medium text-primary-text tabular-nums">{impactScore}%</div>
                    <div className="mt-1 text-muted">Impact score</div>
                  </div>
                </div>
              </InfoCard>

              <InfoCard icon={ShieldCheck} title="ATS Optimization" subtitle="Keyword readiness">
                <p className="text-xs text-muted leading-relaxed">
                  Review matched skills and repair formatting issues before submitting applications.
                </p>
              </InfoCard>
            </div>
          </div>
        </div>

        {/* Feature grid */}
        <div className="mt-8 grid md:grid-cols-3 gap-4">
          {[
            { icon: Target, title: 'ATS Diagnostics', subtitle: 'Actionable checks for automated screening' },
            { icon: Wand2, title: 'Bullet Coaching', subtitle: 'Tighter phrasing with your real metrics' },
            { icon: Settings, title: 'Typography Controls', subtitle: 'Margins, density, accents, and order' },
          ].map(({ icon: Icon, title, subtitle }) => (
            <div
              key={title}
              className="rounded-xl border border-border bg-surface p-5"
            >
              <Icon className="w-5 h-5 text-primary-text" aria-hidden="true" />
              <div className="text-sm font-medium mt-3 text-foreground">{title}</div>
              <div className="text-xs text-muted mt-1">{subtitle}</div>
            </div>
          ))}
        </div>

        {/* Resume Snapshot + AI Assist */}
        <div className="mt-8 grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-surface p-5">
            <div className="font-mono text-xs text-foreground">Resume Snapshot</div>
            <div className="mt-2.5 text-sm text-muted leading-relaxed">
              Preview A4 templates side by side and switch styles without re-entering section content.
            </div>
            <div className="mt-4 grid grid-cols-1 min-[360px]:grid-cols-3 gap-3">
              {TEMPLATE_LIST.filter((t) => t.premium).slice(0, 3).map((item) => (
                <div key={item.id} className="overflow-hidden rounded-lg border border-border bg-card">
                  <div
                    className="h-24 bg-cover bg-center"
                    style={{ backgroundImage: `url(${TEMPLATE_SAMPLES[item.id]?.image || TEMPLATE_SAMPLES.modern?.bg})` }}
                  />
                  <div className="p-2 text-xs text-muted truncate">{item.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-5">
            <div className="font-mono text-xs text-foreground">AI Assistance</div>
            <div className="mt-2.5 text-sm text-muted leading-relaxed">
              Strengthen your summary, sharpen work bullets, and compare keywords against target roles.
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-border bg-card p-3.5">
                <div className="font-mono text-xs text-muted">Role Alignment</div>
                <div className="mt-1.5 text-xs text-foreground leading-relaxed">Align section wording to specific job descriptions.</div>
              </div>
              <div className="rounded-lg border border-border bg-card p-3.5">
                <div className="font-mono text-xs text-muted">Impact</div>
                <div className="mt-1.5 text-xs text-foreground leading-relaxed">Highlight verifiable outcomes clearly.</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* CTA bar */}
      <div className="mt-6 rounded-2xl border border-border bg-card shadow-card p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="text-sm font-medium text-foreground flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary-text" aria-hidden="true" />
              Next Steps
            </div>
            <div className="text-xs text-muted mt-1.5">
              Continue editing your resume to improve ATS coverage, save named snapshots, or share a public link.
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate(activeResume?.id ? `/builder/${activeResume.id}` : '/premium')}
            className="inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover transition-colors shrink-0"
          >
            {activeResume?.id ? 'Continue Latest Resume' : 'Open Pro Builder'}
          </button>
        </div>
      </div>
    </div>
  )
}
