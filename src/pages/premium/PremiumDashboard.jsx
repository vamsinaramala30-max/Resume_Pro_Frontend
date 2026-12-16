import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Crown, Sparkles, ShieldCheck, Target, Wand2, Settings, BarChart3, LayoutGrid } from 'lucide-react'
import { TEMPLATE_LIST, TEMPLATE_SAMPLES } from '../../lib/templateSamples.js'
import { readJSON, STORAGE_KEYS } from '../../lib/storage.js'
import { useAuth } from '../../lib/authStore.js'
import { apiGetMyResumes } from '../../lib/apiResume.js'
import { normalizeResumePayload } from '../../lib/resume/schemaV2.js'
import { calculateATSScore } from '../../lib/atsScore.js'

function Meter({ label, value, hint }) {
  return (
    <div className="rounded-3xl border border-border bg-card shadow-card p-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-sm font-bold text-foreground">{label}</div>
          {hint && <div className="text-xs text-muted-foreground mt-1 font-medium">{hint}</div>}
        </div>
        <div className="text-primary font-black text-xl">{value}%</div>
      </div>
      <div className="mt-4 h-2 bg-surface-elevated rounded-full overflow-hidden">
        <div className="h-full bg-primary transition-all duration-500 ease-out" style={{ width: `${value}%` }} />
      </div>
    </div>
  )
}

function InfoCard({ icon: Icon, title, subtitle, children }) {
  return (
    <div className="rounded-3xl border border-border bg-card shadow-card p-5">
      <div className="flex items-center gap-3">
        <Icon className="w-5 h-5 text-primary" />
        <div>
          <div className="text-sm font-bold text-foreground">{title}</div>
          {subtitle && <div className="text-xs text-muted-foreground mt-1">{subtitle}</div>}
        </div>
      </div>
      {children && <div className="mt-4">{children}</div>}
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
  const { token } = useAuth()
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

  return (
    <div className="relative z-10 w-full">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative overflow-hidden rounded-3xl border border-border bg-card shadow-card p-8 lg:p-12"
      >
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-8">
          <div className="flex-1">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-surface-elevated border border-border">
              <Crown className="w-4 h-4 text-primary" />
              <span className="text-xs font-bold tracking-widest uppercase text-foreground/80">Premium Dashboard</span>
            </div>
            <h1 className="mt-6 text-h2 md:text-h1 font-black tracking-tight text-foreground">Luxury tools for your next resume</h1>
            <p className="mt-4 text-body-large text-muted-foreground max-w-2xl">
              AI scoring, ATS optimization, premium templates, and version snapshots for every application.
              {cloudResumes.length > 0 ? ` Tracking ${cloudResumes.length} cloud resume${cloudResumes.length === 1 ? '' : 's'}.` : ''}
            </p>

            <div className="mt-10 grid sm:grid-cols-2 gap-4">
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
              <InfoCard icon={LayoutGrid} title="Premium Templates" subtitle="Multiple design styles">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Modern, Royal, Luxury, Creative, Executive, and Sleek layouts with richer typography and visual hierarchy.
                </p>
              </InfoCard>

              <InfoCard icon={Sparkles} title="AI Resume Scoring" subtitle="Quality and clarity">
                <div className="grid grid-cols-2 gap-3">
                  <div className="text-xs rounded-2xl bg-surface-elevated border border-border p-3">
                    <div className="font-black text-primary">{clarityScore}%</div>
                    <div className="mt-1 text-muted-foreground">Clarity score</div>
                  </div>
                  <div className="text-xs rounded-2xl bg-surface-elevated border border-border p-3">
                    <div className="font-black text-primary">{impactScore}%</div>
                    <div className="mt-1 text-muted-foreground">Impact score</div>
                  </div>
                </div>
              </InfoCard>

              <InfoCard icon={ShieldCheck} title="ATS Optimization" subtitle="Keyword readiness">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Learn which sections are strongest and where to improve for a higher application pass rate.
                </p>
              </InfoCard>
            </div>
          </div>
        </div>

        {/* Feature grid */}
        <div className="mt-10 grid md:grid-cols-3 gap-4">
          {[
            { icon: Target, title: 'AI ATS Checker', subtitle: 'Actionable fixes for hiring systems' },
            { icon: Wand2, title: 'Grammar Improvement', subtitle: 'Sharper sentences, stronger impact' },
            { icon: Settings, title: 'Customization', subtitle: 'Colors, fonts, and section layout' },
          ].map(({ icon: Icon, title, subtitle }) => (
            <motion.div
              key={title}
              whileHover={{ y: -4 }}
              className="rounded-3xl border border-border bg-surface-elevated shadow-card p-5 hover:border-primary/30 hover:shadow-card-hover transition-all"
            >
              <Icon className="w-6 h-6 text-primary-text" aria-hidden="true" />
              <div className="text-sm font-bold mt-3 text-foreground">{title}</div>
              <div className="text-xs text-muted-foreground mt-2">{subtitle}</div>
            </motion.div>
          ))}
        </div>

        {/* Resume Snapshot + AI Assist */}
        <div className="mt-8 grid gap-4 lg:grid-cols-2">
          <div className="rounded-3xl border border-border bg-surface-elevated p-5">
            <div className="text-sm font-bold text-foreground uppercase tracking-[0.18em]">Resume Snapshot</div>
            <div className="mt-4 text-sm text-muted-foreground leading-relaxed">
              Explore premium template previews, polished spacing, and live output for every application.
            </div>
            <div className="mt-5 grid grid-cols-1 min-[360px]:grid-cols-3 gap-3">
              {TEMPLATE_LIST.filter((t) => t.premium).slice(0, 3).map((item) => (
                <div key={item.id} className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
                  <div
                    className="h-24 bg-cover bg-center"
                    style={{ backgroundImage: `url(${TEMPLATE_SAMPLES[item.id]?.image || TEMPLATE_SAMPLES.modern?.bg})` }}
                  />
                  <div className="p-2 text-xs text-muted-foreground truncate">{item.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-border bg-surface-elevated p-5">
            <div className="text-sm font-bold text-foreground uppercase tracking-[0.18em]">AI Assist</div>
            <div className="mt-4 text-sm text-muted-foreground leading-relaxed">
              Use built-in AI suggestions to strengthen your career summary, sharpen project bullets, and refine keyword language for hiring managers.
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-border bg-card p-4">
                <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Personalization</div>
                <div className="mt-2 text-sm text-foreground">Align sections to your target role with tailored wording.</div>
              </div>
              <div className="rounded-2xl border border-border bg-card p-4">
                <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Impact</div>
                <div className="mt-2 text-sm text-foreground">Add metrics-focused phrasing for stronger results.</div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* CTA bar */}
      <div className="mt-8 rounded-3xl border border-border bg-card shadow-card p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="text-sm font-bold text-foreground flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary-text" aria-hidden="true" />
              Premium Next Steps
            </div>
            <div className="text-xs text-muted-foreground mt-2">
              Continue editing your resume to boost your ATS score, create version snapshots, or share a public link.
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate(activeResume?.id ? `/builder/${activeResume.id}` : '/premium')}
            className="inline-flex items-center justify-center rounded-2xl bg-primary px-5 py-3 text-sm font-black text-primary-foreground hover:brightness-110 transition shrink-0"
          >
            {activeResume?.id ? 'Continue Latest Resume' : 'Open Premium Builder'}
          </button>
        </div>
      </div>
    </div>
  )
}
