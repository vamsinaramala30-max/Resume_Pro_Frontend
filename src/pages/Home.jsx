import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  Crown,
  Download,
  ShieldCheck,
  Sparkles,
  Zap,
  Briefcase,
  Layers,
  Terminal,
  ChevronRight,
} from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { EDITORIAL_EASE, isMotionDomAvailable } from '../lib/motionConfig.js'
import { apiGetPlans } from '../lib/apiPayment.js'
import {
  ScrollProgressRule,
  EditorialReveal,
  StaggerGrid,
  StaggerItem,
  ScrollSpreadDeck,
  InteractiveCarousel,
  SegmentedTabs,
  AccordionItem,
  SpatialTiltSurface,
  FloatingSectionRail,
  RegistrationCorners,
  ScrollHairlineRule,
  ParallaxPlateNumeral,
  PinnedStoryStage,
} from '../components/ui/MotionPrimitives.jsx'

const HOME_CHAPTERS = [
  { id: 'hero', label: 'Overview' },
  { id: 'trusted', label: 'Tracks' },
  { id: 'features', label: 'Craft' },
  { id: 'builder', label: 'Studio' },
  { id: 'templates', label: 'Layouts' },
  { id: 'ats', label: 'ATS' },
  { id: 'testimonials', label: 'Stories' },
  { id: 'pricing', label: 'Plans' },
  { id: 'faq', label: 'FAQ' },
]

const CAPABILITY_STRIP = [
  { label: '9 resume layouts', detail: 'Free and Pro templates synced across web and PDF' },
  { label: 'A4 print fidelity', detail: 'Margins, hierarchy, and line wraps match export' },
  { label: 'Targeted tailoring', detail: 'Role-specific ATS checks and bullet rewrites' },
]

const WORKFLOW_PROFILES = [
  {
    name: 'Software Engineering',
    focus: 'Systems, latency, ownership & architecture bullets',
    pattern: 'Leads with scale metrics, database choices, reliability trade-offs, and deployment scope.',
    recommended: 'Technical Systems',
  },
  {
    name: 'Product Management',
    focus: 'Roadmap outcomes, adoption & cross-team execution',
    pattern: 'Pairs problem diagnosis with conversion, retention, and cross-functional shipping evidence.',
    recommended: 'Modern Single-Column',
  },
  {
    name: 'Product & UX Design',
    focus: 'Research synthesis, design systems & funnel lifts',
    pattern: 'Highlights token architecture, usability research findings, accessibility standards, and outcomes.',
    recommended: 'Product & Design',
  },
  {
    name: 'Data & Analytics',
    focus: 'Pipelines, experimentation & decision impact',
    pattern: 'Surfaces SQL/modeling workflows, experiment design, and downstream business clarity.',
    recommended: 'Minimal ATS Baseline',
  },
  {
    name: 'Graduates & Internships',
    focus: 'Projects, coursework & structured single-page clarity',
    pattern: 'Organizes academic capstones, open-source PRs, and internships tightly inside one clean A4 sheet.',
    recommended: 'Executive Classic',
  },
  {
    name: 'Engineering Leadership',
    focus: 'Org scaling, delivery cadence & technical strategy',
    pattern: 'Balances hands-on architectural governance with hiring, mentorship, and multi-team delivery.',
    recommended: 'Executive Classic',
  },
]

const FEATURES = [
  {
    icon: Sparkles,
    title: 'AI bullet coaching',
    desc: 'Rewrite experience bullets for clarity and measurable impact without inventing facts.',
    detail: 'Compares passive responsibilities against active outcomes and prompts specifically for metrics you already own.',
    category: 'Writing',
    to: '/builder',
    cta: 'Open builder',
  },
  {
    icon: ShieldCheck,
    title: 'ATS parser checks',
    desc: 'Verify heading hierarchy, section ordering, and keyword alignment before submitting.',
    detail: 'Catches non-standard headings, missing contact metadata, and broken chronology prior to export.',
    category: 'Readability',
    to: '/builder',
    cta: 'Check resume',
  },
  {
    icon: Crown,
    title: 'Curated A4 templates',
    desc: 'Clean single-column and editorial layouts engineered for consistent print pagination.',
    detail: 'Switch typography, density, and accent balance seamlessly across 9 A4 presets without losing field data.',
    category: 'Typography',
    to: '/templates',
    cta: 'Browse layouts',
  },
  {
    icon: Download,
    title: 'PDF & DOCX export',
    desc: 'Download print-ready PDFs or editable Word files whenever a role requires a specific format.',
    detail: 'Selectable vector text inside every exported PDF alongside structured Word (.docx) documents.',
    category: 'Export',
    to: '/builder',
    cta: 'Try export',
  },
  {
    icon: Zap,
    title: 'Live section scoring',
    desc: 'See immediate feedback on resume completeness, keyword density, and bullet strength as you edit.',
    detail: 'Live breakdown tracks Contact, Summary, Experience, Skills, and Education completeness continuously.',
    category: 'Diagnostics',
    to: '/builder',
    cta: 'Open workspace',
  },
  {
    icon: Briefcase,
    title: 'Job-matched tailoring',
    desc: 'Paste a job description to surface missing skills and adjust phrasing for that opening.',
    detail: 'Review side-by-side suggested edits and approve only the exact bullet or skill updates you want.',
    category: 'Tailoring',
    to: '/builder',
    cta: 'Tailor draft',
  },
  {
    icon: Layers,
    title: 'Cloud version history',
    desc: 'Save multiple tailored drafts in your account and restore earlier snapshots anytime.',
    detail: 'Pin your primary master resume and branch targeted application drafts cleanly in one library.',
    category: 'Versions',
    to: '/resumes',
    cta: 'View drafts',
  },
  {
    icon: Terminal,
    title: 'Role assessments',
    desc: 'Complete onboarding and role skill checks inside the workspace to guide targeted practice.',
    detail: 'Independent topic evaluations surface verified strengths alongside actionable skill practice links.',
    category: 'Readiness',
    to: '/skills',
    cta: 'Explore skills',
  },
]

const SIGNATURE_TEMPLATES = [
  {
    key: 'executive',
    name: 'Executive Classic',
    tag: 'Serif display · Single column',
    desc: 'Balanced serif hierarchy paired with crisp chronological roles for senior leadership.',
    lines: ['w-3/4', 'w-full', 'w-5/6', 'w-2/3'],
  },
  {
    key: 'modern',
    name: 'Modern Single-Column',
    tag: 'Sans + Mono · High scan rate',
    desc: 'Clean vertical rhythm engineered for rapid ATS screening and technical recruiting.',
    lines: ['w-2/3', 'w-5/6', 'w-full', 'w-4/5'],
  },
  {
    key: 'technical',
    name: 'Technical Systems',
    tag: 'Dense stack · Architecture focus',
    desc: 'Structured core skills blocks paired with latency, scale, and shipping outcomes.',
    lines: ['w-4/5', 'w-full', 'w-3/4', 'w-5/6'],
  },
]

const HERO_ANATOMY_ZONES = [
  {
    id: 'typography',
    code: '01 Type',
    title: 'Editorial serif & hierarchy scale',
    note: 'Name, role, and summary sit on crisp baseline spacing so recruiters parse seniority immediately.',
  },
  {
    id: 'bullets',
    code: '02 Bullets',
    title: 'Outcome-first work evidence',
    note: 'Structured bullet tokens keep metrics legible without awkward wrapping across A4 boundaries.',
  },
  {
    id: 'parser',
    code: '03 Parser',
    title: 'Single-flow AST reading order',
    note: 'Predictable heading nodes and metrics export cleanly to searchable UTF-8 PDFs and DOCX files.',
  },
]

const STUDIO_BEATS = [
  {
    id: 'raw',
    num: '01',
    eyebrow: 'Draft Input',
    meta: 'Bullet Framing',
    title: 'Turn rough experience notes into clear proof',
    description:
      'Compare raw responsibility drafts against tightened, action-first bullets framed strictly around your own metrics.',
  },
  {
    id: 'parsed',
    num: '02',
    eyebrow: 'Live Check',
    meta: 'ATS Readability',
    title: 'Calibrate section hierarchy as you type',
    description:
      'Watch reading order, completeness scores, and role clarity update continuously inside the workspace.',
  },
  {
    id: 'proof',
    num: '03',
    eyebrow: 'Print Proof',
    meta: '210 × 297 mm',
    title: 'Export deterministic PDF & DOCX editions',
    description:
      'Fixed A4 aspect preview matches exported line breaks, margins, and typography pixel-for-pixel.',
  },
]

const TEMPLATE_SHOWCASE = [
  { name: 'Executive Classic', desc: 'Balanced serif headings paired with crisp chronological job blocks.', activePct: 'w-2/5', tag: 'Free' },
  { name: 'Modern Single-Column', desc: 'Clean typographic spacing built for fast recruiter and ATS scanning.', activePct: 'w-3/5', tag: 'Free' },
  { name: 'Minimal ATS Baseline', desc: 'High-contrast single flow focused strictly on content density.', activePct: 'w-2/4', tag: 'Free' },
  { name: 'Technical Systems', desc: 'Structured stack grouping alongside detailed architecture outcomes.', activePct: 'w-4/5', tag: 'Pro' },
  { name: 'Product & Design', desc: 'Generous whitespace for cross-functional scope and impact summaries.', activePct: 'w-1/3', tag: 'Pro' },
  { name: 'Academic & Research', desc: 'Extended support for publications, certifications, and teaching work.', activePct: 'w-3/4', tag: 'Pro' },
]

const WORKFLOW_NOTES = [
  {
    persona: 'Senior Product Manager',
    focus: 'Outcome rewriting',
    quote: 'Turning a two-page list of responsibilities into a tight one-page story with clear product metrics made screening calls noticeably faster.',
  },
  {
    persona: 'Staff Backend Engineer',
    focus: 'ATS alignment',
    quote: 'Single-column heading structure kept system architecture skills intact cleanly across PDF downloads and automated application parsers.',
  },
  {
    persona: 'Product Designer',
    focus: 'Print consistency',
    quote: 'Typography scale, margins, and line breaks stayed identical between the live editor canvas and the final PDF sent to hiring managers.',
  },
  {
    persona: 'Engineering Manager',
    focus: 'Version snapshots',
    quote: 'Keeping separate platform and general leadership versions in one workspace removed the need to maintain duplicate word processor files.',
  },
  {
    persona: 'Growth & Analytics Lead',
    focus: 'Role tailoring',
    quote: 'Running a quick keyword comparison against each job description highlights missing domain terms in seconds without fluff.',
  },
  {
    persona: 'Solutions Architect',
    focus: 'Structured import',
    quote: 'Uploading an existing draft into clean sections saved hours of manual reformatting before an application deadline.',
  },
]

const PRESET_FAQS = [
  {
    q: 'Will my resume look the same in the exported PDF?',
    a: 'Yes. Every layout renders on fixed A4 geometry inside the workspace so line wraps, margins, and typography remain consistent when exported to PDF or DOCX.',
  },
  {
    q: 'How does the ATS check work?',
    a: 'It inspects section headings, date formatting, keyword overlap against your target role, and concise bullet structure so screening software parses every field cleanly.',
  },
  {
    q: 'Can I save and compare different versions?',
    a: 'Yes. Free accounts include up to 3 cloud-saved resumes, and Pro removes the limit while adding named version snapshots you can restore later.',
  },
  {
    q: 'Does the AI rewrite fabricate metrics or experience?',
    a: 'No. Suggestions focus on sharper action verbs, cleaner phrasing, and prompting you for real outcomes rather than inventing numbers.',
  },
  {
    q: 'Are DOCX downloads supported as well as PDF?',
    a: 'Yes. You can export high-fidelity PDFs or structured Word (.docx) documents directly from the workspace builder.',
  },
  {
    q: 'What is included in the Free plan?',
    a: 'Free is ₹0 and includes up to 3 cloud-saved resumes, Free ATS-safe templates, live split-screen A4 preview, and 10 AI assistant requests per day.',
  },
]

function SectionHeader({ eyebrow, title, desc, alignment = 'center' }) {
  const isLeft = alignment === 'left'
  return (
    <EditorialReveal className={`space-y-3 ${isLeft ? 'text-left' : 'text-center'}`}>
      <div className="text-xs font-mono text-primary-text tracking-wide">{eyebrow}</div>
      <h2 className="font-display font-display-section font-normal text-foreground">
        {title}
      </h2>
      <p className={`max-w-2xl text-muted text-sm sm:text-base leading-relaxed ${isLeft ? '' : 'mx-auto'}`}>
        {desc}
      </p>
    </EditorialReveal>
  )
}

export default function Home({ user }) {
  const shouldReduceMotion = useReducedMotion()
  const canMotion = isMotionDomAvailable() && !shouldReduceMotion
  const [publicPlans, setPublicPlans] = useState(null)

  useEffect(() => {
    let active = true
    apiGetPlans()
      .then((response) => {
        if (active && Array.isArray(response?.plans)) {
          setPublicPlans(response.plans.filter((plan) => ['FREE', 'PRO_MONTHLY', 'PRO_YEARLY'].includes(plan.id)))
        }
      })
      .catch((error) => {
        console.error('Unable to load public plan pricing for the homepage.', error)
      })
    return () => { active = false }
  }, [])

  const resumeModes = useMemo(
    () => [
      {
        key: 'Product',
        candidate: 'Aarav Mehta',
        role: 'Senior Product Manager · Bengaluru',
        contact: 'aarav.mehta@example.in · github.com/aaravm',
        title: 'Product Resume',
        summary: 'Product lead focused on B2B onboarding, checkout conversion, and cross-functional delivery.',
        rawBullet: 'Managed merchant onboarding product updates and worked with payments engineers.',
        refinedBullet: 'Redesigned self-serve merchant onboarding, cutting activation drop-off from 38% to 21% in two quarters',
        bullets: [
          'Redesigned self-serve merchant onboarding, cutting activation drop-off from 38% to 21% in two quarters',
          'Shipped GST invoicing and multi-currency payouts across 14,000+ active seller accounts',
          'Partnered with platform engineering to halve webhook retry failures during peak billing cycles',
        ],
        score: 92,
        metrics: { ats: 94, clarity: 91, impact: 92 },
      },
      {
        key: 'Design',
        candidate: 'Kavya Nair',
        role: 'Staff Product Designer · Mumbai',
        contact: 'kavya.nair@example.in · kavyanair.design',
        title: 'Design Resume',
        summary: 'Systems designer specializing in accessible component libraries and high-trust financial workflows.',
        rawBullet: 'Updated UI components across apps and ran design reviews for KYC pages.',
        refinedBullet: 'Unified 4 legacy web products onto one token-driven design system used across 22 engineering squads',
        bullets: [
          'Unified 4 legacy web products onto one token-driven design system used across 22 engineering squads',
          'Simplified KYC document review flows, lifting first-pass verification completion by 24%',
          'Established WCAG AA contrast checks and keyboard focus specs directly in shared Figma libraries',
        ],
        score: 95,
        metrics: { ats: 96, clarity: 97, impact: 92 },
      },
      {
        key: 'Engineering',
        candidate: 'Rohan Kulkarni',
        role: 'Principal Systems Engineer · Hyderabad',
        contact: 'rohan.k@example.in · github.com/rkulkarni',
        title: 'Engineering Resume',
        summary: 'Backend architect building deterministic billing pipelines, search indexes, and resilient APIs.',
        rawBullet: 'Improved backend PDF workers and fixed database locking bugs on checkout.',
        refinedBullet: 'Re-architected asynchronous PDF rendering workers in Node and Chromium, lowering p95 latency from 4.2s to 890ms',
        bullets: [
          'Re-architected asynchronous PDF rendering workers in Node and Chromium, lowering p95 latency from 4.2s to 890ms',
          'Eliminated double-charge race conditions with idempotent Postgres advisory locks on checkout paths',
          'Owned zero-downtime schema migrations across 180M+ rows with automated rollback checks',
        ],
        score: 94,
        metrics: { ats: 98, clarity: 92, impact: 95 },
      },
    ],
    []
  )

  const [modeKey, setModeKey] = useState('Product')
  const [heroLens, setHeroLens] = useState('typography')
  const [studioBeatId, setStudioBeatId] = useState('raw')
  const [activeTrackIdx, setActiveTrackIdx] = useState(0)
  const [activeFeatureIdx, setActiveFeatureIdx] = useState(0)
  const [draftStage, setDraftStage] = useState('refined')
  const [selectedDeckIndex, setSelectedDeckIndex] = useState(1)
  const [openFaqIdx, setOpenFaqIdx] = useState(0)

  const activeLens = HERO_ANATOMY_ZONES.find((z) => z.id === heroLens) || HERO_ANATOMY_ZONES[0]

  const mode = useMemo(
    () => resumeModes.find((m) => m.key === modeKey) || resumeModes[0],
    [resumeModes, modeKey]
  )

  const modeTabs = useMemo(
    () => resumeModes.map((m) => ({ id: m.key, label: m.key })),
    [resumeModes]
  )

  const activeFeature = FEATURES[activeFeatureIdx] || FEATURES[0]
  const ActiveFeatureIcon = activeFeature.icon

  const signatureDeckCards = useMemo(
    () =>
      SIGNATURE_TEMPLATES.map((tpl, idx) => ({
        key: tpl.key,
        content: (
          <div className="space-y-4 h-full flex flex-col justify-between min-w-0">
            <div className="space-y-2.5 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <span className="font-mono text-[11px] text-primary-text whitespace-nowrap shrink-0">
                  {String(idx + 1).padStart(2, '0')} · Preset
                </span>
                <span className="font-mono text-[11px] text-muted leading-snug">{tpl.tag}</span>
              </div>
              <h3 className="font-display text-xl font-normal text-foreground leading-snug">{tpl.name}</h3>
              <p className="text-xs text-muted leading-relaxed">{tpl.desc}</p>
            </div>

            <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2">
              {tpl.lines.map((wClass, lIdx) => (
                <div
                  key={lIdx}
                  className={`h-1.5 rounded-full ${lIdx === 0 ? 'bg-primary/65' : 'bg-border/70'} ${wClass}`}
                />
              ))}
            </div>
          </div>
        ),
      })),
    []
  )

  return (
    <div className="relative min-h-screen text-foreground overflow-x-clip bg-background font-sans">
      <ScrollProgressRule />
      <FloatingSectionRail sections={HOME_CHAPTERS} />

      <div className="pt-4 sm:pt-8 pb-20 sm:pb-24">
        {/* Hero — Asymmetric Editorial Composition + Layered Floating Paper Surface */}
        <section
          id="hero"
          style={{ scrollMarginTop: '6rem' }}
          aria-labelledby="hero-heading"
          className="pt-4 sm:pt-8 pb-16 sm:pb-24 px-4 sm:px-6 lg:px-8"
        >
          <div className="max-w-7xl mx-auto grid grid-cols-1 gap-12 lg:gap-16 lg:grid-cols-[1.06fr_0.94fr] items-center">
            <div className="space-y-6 sm:space-y-7 text-left min-w-0">
              <EditorialReveal delay={0.02} y={8}>
                <div className="font-mono text-xs text-primary-text">
                  Editorial A4 Resume Workspace
                </div>
              </EditorialReveal>

              <EditorialReveal delay={0.06} y={12}>
                <h1
                  id="hero-heading"
                  className="font-display font-display-hero font-normal text-foreground"
                >
                  Write a structured resume,{' '}
                  <em className="italic text-primary-text">ready for print</em> and parser review
                </h1>
              </EditorialReveal>

              <EditorialReveal delay={0.1} y={10}>
                <p className="max-w-xl text-base sm:text-lg leading-relaxed text-muted">
                  Choose an A4 template, organize your experience with clear hierarchy, check ATS readability, and export pixel-accurate PDF or DOCX files in minutes.
                </p>
              </EditorialReveal>

              <EditorialReveal delay={0.14} y={10}>
                <div className="flex flex-col sm:flex-row gap-3 sm:max-w-md pt-1">
                  <Link
                    to={user ? '/select' : '/auth'}
                    className="group flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-medium text-primary-foreground hover:bg-primary-hover transition-[background-color,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <span>{user ? 'Open Workspace' : 'Start Building Free'}</span>
                    <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>

                  <Link
                    to="/templates"
                    className="flex-1 min-h-[46px] inline-flex items-center justify-center rounded-lg border border-border bg-card px-5 py-3 text-sm font-medium text-foreground hover:bg-surface-hover transition-[background-color,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    Browse Templates
                  </Link>
                </div>
              </EditorialReveal>

              <StaggerGrid
                stagger={0.06}
                className="grid gap-4 sm:grid-cols-3 pt-6 border-t border-border max-w-2xl"
              >
                {CAPABILITY_STRIP.map((item) => (
                  <StaggerItem key={item.label} className="space-y-1">
                    <div className="text-sm font-medium text-foreground">{item.label}</div>
                    <p className="text-xs leading-relaxed text-muted">{item.detail}</p>
                  </StaggerItem>
                ))}
              </StaggerGrid>
            </div>

            {/* Stacked Spatial A4 Paper Sheet Preview with Living Anatomy Inspector */}
            <EditorialReveal delay={0.12} className="min-w-0 relative">
              <div
                aria-hidden="true"
                className="pointer-events-none hidden lg:block absolute -inset-x-6 -top-6 bottom-6 rounded-3xl atelier-dot-grid opacity-55 [mask-image:radial-gradient(closest-side,black,transparent)]"
              />
              <div className="relative space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <SegmentedTabs
                    tabs={modeTabs}
                    value={modeKey}
                    onChange={setModeKey}
                    ariaLabel="Sample resume role preview"
                  />
                  <span className="font-mono text-[11px] text-muted tabular-nums">
                    A4 · 210 × 297 mm
                  </span>
                </div>

                <SpatialTiltSurface maxTilt={2.8} className="relative pt-2 pb-5 sm:pb-7">
                  <RegistrationCorners className="hidden sm:block" />
                  <div
                    aria-hidden="true"
                    className="hidden sm:block absolute inset-x-5 top-0 bottom-8 rounded-xl border border-border bg-surface-elevated/80 -rotate-[1.8deg]"
                  />
                  <div
                    aria-hidden="true"
                    className="hidden sm:block absolute inset-x-2.5 top-1 bottom-7 rounded-xl border border-border bg-card/90 rotate-[1.1deg]"
                  />

                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={mode.key}
                      initial={!canMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={!canMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      transition={!canMotion ? { duration: 0 } : { duration: 0.2, ease: EDITORIAL_EASE }}
                      className="relative z-10 rounded-xl border border-border atelier-folio-paper shadow-card-hover p-5 sm:p-7 space-y-4"
                    >
                      <div
                        className={`rounded-lg transition-all duration-200 ${
                          heroLens === 'typography'
                            ? 'ring-2 ring-primary/55 bg-[#8a5e14]/[0.04] -mx-2 px-2 py-1.5'
                            : 'border-b border-[#e3ddd2] pb-3.5'
                        } flex flex-col sm:flex-row sm:items-baseline justify-between gap-1`}
                      >
                        <div>
                          <div className="font-display text-2xl font-medium tracking-tight text-[#1f1b16]">
                            {mode.candidate}
                          </div>
                          <div className="text-xs font-medium text-[#6b6257] mt-0.5">{mode.role}</div>
                        </div>
                        <div className="font-mono text-[10px] text-[#6b6257]">{mode.contact}</div>
                      </div>

                      <p className="text-xs leading-relaxed text-[#4f473e]">{mode.summary}</p>

                      <div
                        className={`space-y-2.5 pt-1 rounded-lg transition-all duration-200 ${
                          heroLens === 'bullets'
                            ? 'ring-2 ring-primary/55 bg-[#8a5e14]/[0.04] -mx-2 px-2 py-2'
                            : ''
                        }`}
                      >
                        <div className="font-mono text-[10px] uppercase tracking-wider text-[#6b6257]">
                          Selected Experience
                        </div>
                        <ul className="space-y-2">
                          {mode.bullets.map((bullet, idx) => (
                            <li key={idx} className="flex items-start gap-2.5 text-xs leading-relaxed text-[#2d2721]">
                              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#8a5e14] shrink-0" aria-hidden="true" />
                              <span>{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div
                        className={`pt-3 border-t border-[#e3ddd2] grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums rounded-lg transition-all duration-200 ${
                          heroLens === 'parser'
                            ? 'ring-2 ring-primary/55 bg-[#8a5e14]/[0.04] -mx-2 px-2 py-2 border-t-transparent'
                            : ''
                        }`}
                      >
                        <div>
                          <span className="text-[#6b6257] block text-[10px]">ATS Parse</span>
                          <span className="font-semibold text-[#1f1b16]">{mode.metrics.ats}%</span>
                        </div>
                        <div>
                          <span className="text-[#6b6257] block text-[10px]">Clarity</span>
                          <span className="font-semibold text-[#1f1b16]">{mode.metrics.clarity}%</span>
                        </div>
                        <div>
                          <span className="text-[#6b6257] block text-[10px]">Impact Fit</span>
                          <span className="font-semibold text-[#8a5e14]">{mode.metrics.impact}%</span>
                        </div>
                      </div>
                    </motion.div>
                  </AnimatePresence>

                  {/* Overlapping Floating Inspection Slip */}
                  <div
                    className="hidden sm:flex items-center gap-3 rounded-lg border border-border bg-card shadow-elevation-3 px-3.5 py-2 absolute bottom-0 left-4 z-20"
                    aria-hidden="true"
                  >
                    <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                    <span className="font-mono text-[11px] text-foreground tabular-nums">
                      Parser score {mode.score}/100 · Headings valid
                    </span>
                  </div>
                </SpatialTiltSurface>

                {/* Interactive Folio Anatomy Lens Bar */}
                <div className="rounded-xl border border-border bg-card shadow-card p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                      Inspect Folio Anatomy
                    </span>
                    <div className="flex flex-wrap gap-1" role="group" aria-label="Resume proof anatomy lens">
                      {HERO_ANATOMY_ZONES.map((zone) => {
                        const active = zone.id === heroLens
                        return (
                          <button
                            key={zone.id}
                            type="button"
                            onClick={() => setHeroLens(zone.id)}
                            onMouseEnter={() => setHeroLens(zone.id)}
                            aria-pressed={active}
                            className={`min-h-[30px] rounded-md px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                              active
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-surface text-muted hover:text-foreground border border-border'
                            }`}
                          >
                            {zone.code}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  <p className="text-xs text-muted leading-relaxed">
                    <strong className="text-foreground font-medium">{activeLens.title}:</strong>{' '}
                    {activeLens.note}
                  </p>
                </div>
              </div>
            </EditorialReveal>
          </div>
        </section>

        {/* Role Tracks — Hairline Interactive Ledger (Zero Card Grid Repetition) */}
        <section
          id="trusted"
          style={{ scrollMarginTop: '6rem' }}
          aria-label="Supported career tracks"
          className="px-4 pb-20 sm:px-6 lg:px-8"
        >
          <div className="max-w-7xl mx-auto border-t border-border pt-14 space-y-8">
            <EditorialReveal className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
              <div className="space-y-1.5">
                <div className="font-mono text-xs text-primary-text">Built for every career stage</div>
                <h2 className="font-display text-2xl sm:text-3xl font-normal tracking-tight text-foreground">
                  Structured guidance across six role tracks
                </h2>
              </div>
              <p className="max-w-xl text-sm text-muted leading-relaxed">
                Select any discipline row to inspect how Resume PRO tailors hierarchy and outcome emphasis.
              </p>
            </EditorialReveal>

            <div className="border-y border-border divide-y divide-border">
              {WORKFLOW_PROFILES.map((track, idx) => {
                const isSelected = idx === activeTrackIdx
                return (
                  <div key={track.name} className="transition-colors hover:bg-surface-hover/35">
                    <button
                      type="button"
                      aria-expanded={isSelected}
                      onClick={() => setActiveTrackIdx(idx)}
                      className="w-full py-4 px-2 sm:px-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                    >
                      <div className="flex items-baseline gap-3 min-w-0">
                        <span className="font-mono text-xs text-primary-text tabular-nums shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className={`text-base font-medium ${isSelected ? 'text-primary-text' : 'text-foreground'}`}>
                          {track.name}
                        </span>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-4 pl-6 sm:pl-0">
                        <span className="text-xs text-muted">{track.focus}</span>
                        <ChevronRight
                          className={`h-4 w-4 text-muted shrink-0 transition-transform duration-150 ${isSelected ? 'rotate-90 text-primary-text' : ''}`}
                          aria-hidden="true"
                        />
                      </div>
                    </button>

                    {isSelected && (
                      <div className="pb-4 px-2 sm:px-3 pl-8 sm:pl-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <p className="text-foreground/85 leading-relaxed max-w-2xl">{track.pattern}</p>
                        <Link
                          to="/templates"
                          className="font-mono text-[11px] text-primary-text hover:underline shrink-0"
                        >
                          Paired layout: {track.recommended} →
                        </Link>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* Capabilities — Asymmetric Sticky Editorial Spotlight + Interactive Index */}
        <section
          id="features"
          style={{ scrollMarginTop: '6rem' }}
          aria-label="Resume PRO features"
          className="px-4 pb-24 sm:px-6 lg:px-8"
        >
          <div className="max-w-7xl mx-auto space-y-10">
            <ScrollHairlineRule label="PLATE 01 · CAPABILITIES" meta="08 INSTRUMENTS" />
            <div className="relative flex items-end justify-between gap-6">
              <SectionHeader
                eyebrow="Workspace capabilities"
                title="Everything needed to draft, verify, and export"
                desc="Explore each tool on the index to inspect how editing, verification, and formatting connect."
                alignment="left"
              />
              <ParallaxPlateNumeral number="01" className="hidden lg:block shrink-0" />
            </div>

            <div className="grid grid-cols-1 gap-8 lg:gap-12 lg:grid-cols-12 items-start">
              {/* Sticky Floating Spotlight Stage */}
              <div className="min-w-0 lg:col-span-5 lg:sticky lg:top-24 rounded-2xl border border-border bg-card p-6 sm:p-7 shadow-card space-y-5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary-text">
                    <ActiveFeatureIcon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-xs text-muted tabular-nums">
                    {String(activeFeatureIdx + 1).padStart(2, '0')} / {String(FEATURES.length).padStart(2, '0')} · {activeFeature.category}
                  </span>
                </div>

                <div className="space-y-2">
                  <h3 className="font-display text-2xl font-normal text-foreground">
                    {activeFeature.title}
                  </h3>
                  <p className="text-sm text-foreground/90 leading-relaxed">
                    {activeFeature.desc}
                  </p>
                  <p className="text-xs text-muted leading-relaxed pt-2 border-t border-border/70">
                    {activeFeature.detail}
                  </p>
                </div>

                <Link
                  to={user || !['/builder', '/resumes', '/skills'].includes(activeFeature.to) ? activeFeature.to : '/auth'}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary-hover transition-colors"
                >
                  <span>{activeFeature.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {/* Interactive Editorial Rows */}
              <div className="min-w-0 lg:col-span-7 border-t border-border divide-y divide-border">
                {FEATURES.map((feat, idx) => {
                  const Icon = feat.icon
                  const isActive = idx === activeFeatureIdx
                  return (
                    <button
                      key={feat.title}
                      type="button"
                      onClick={() => setActiveFeatureIdx(idx)}
                      onMouseEnter={() => setActiveFeatureIdx(idx)}
                      aria-current={isActive ? 'true' : undefined}
                      className={`w-full py-4 px-3 flex items-start gap-4 text-left transition-colors cursor-pointer relative ${
                        isActive ? 'bg-surface' : 'hover:bg-surface-hover/40'
                      }`}
                    >
                      <span
                        className={`mt-1 w-0.5 self-stretch rounded-full transition-colors ${
                          isActive ? 'bg-primary' : 'bg-transparent'
                        }`}
                        aria-hidden="true"
                      />
                      <Icon
                        className={`mt-0.5 h-4 w-4 shrink-0 ${isActive ? 'text-primary-text' : 'text-muted'}`}
                        aria-hidden="true"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-sm font-medium ${isActive ? 'text-foreground' : 'text-foreground/85'}`}>
                            {feat.title}
                          </span>
                          <span className="font-mono text-[11px] text-muted">{feat.category}</span>
                        </div>
                        <p className="mt-1 text-xs text-muted leading-relaxed">{feat.desc}</p>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Studio — Sticky Multi-Beat Transformation Stage */}
        <section
          id="builder"
          style={{ scrollMarginTop: '6rem' }}
          aria-label="Resume builder workflow"
          className="px-4 pb-24 sm:px-6 lg:px-8"
        >
          <div className="max-w-7xl mx-auto space-y-10">
            <ScrollHairlineRule label="PLATE 02 · STUDIO WORKFLOW" meta="DRAFT → PARSE → PRINT" />
            <div className="relative flex items-end justify-between gap-6">
              <SectionHeader
                eyebrow="Split-screen editor"
                title="See exact A4 pagination while you write"
                desc="Select or scroll through each workflow stage to trace how notes transform into clean A4 output."
                alignment="left"
              />
              <ParallaxPlateNumeral number="02" className="hidden lg:block shrink-0" />
            </div>

            <PinnedStoryStage
              steps={STUDIO_BEATS}
              activeStepId={studioBeatId}
              onSelectStep={setStudioBeatId}
              renderPreview={(step) => (
                <SpatialTiltSurface maxTilt={2} className="relative">
                  <RegistrationCorners className="hidden sm:block" />
                  <div className="rounded-2xl border border-border bg-card p-5 sm:p-7 space-y-6 shadow-card-hover">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                      <div>
                        <div className="font-mono text-[11px] text-primary-text">
                          STAGE {step.num} · {mode.key} draft
                        </div>
                        <div className="mt-0.5 font-display text-2xl font-normal text-foreground">
                          {mode.title}
                        </div>
                      </div>
                      <SegmentedTabs
                        tabs={modeTabs}
                        value={modeKey}
                        onChange={setModeKey}
                        ariaLabel="Switch studio sample role"
                      />
                    </div>

                    {step.id === 'raw' && (
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs text-muted">
                            Interactive Bullet Refinement
                          </span>
                          <SegmentedTabs
                            ariaLabel="Compare bullet rewrite"
                            value={draftStage}
                            onChange={setDraftStage}
                            tabs={[
                              { id: 'raw', label: 'Raw note' },
                              { id: 'refined', label: 'Tailored bullet' },
                            ]}
                          />
                        </div>
                        <div className="rounded-xl border border-border bg-surface p-4 sm:p-5 space-y-2.5">
                          <p className="text-sm text-foreground leading-relaxed border-l-2 border-primary pl-3.5 py-0.5">
                            {draftStage === 'raw' ? mode.rawBullet : mode.refinedBullet}
                          </p>
                          <p className="text-xs text-muted leading-relaxed">
                            {draftStage === 'raw'
                              ? 'Generic duty phrasing omits scope, scale, and concrete engineering or product impact.'
                              : 'Action-first framing clarifies scope and measurable outcomes strictly from facts you enter.'}
                          </p>
                        </div>
                      </div>
                    )}

                    {step.id === 'parsed' && (
                      <div className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                          {[
                            { title: 'Overall readiness', percentage: mode.score },
                            { title: 'ATS structure', percentage: mode.metrics.ats },
                            { title: 'Section clarity', percentage: mode.metrics.clarity },
                            { title: 'Impact phrasing', percentage: mode.metrics.impact },
                          ].map((barObj) => (
                            <div key={barObj.title} className="rounded-xl border border-border bg-surface p-3.5 space-y-2">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-muted">{barObj.title}</span>
                                <span className="text-foreground font-mono font-medium tabular-nums">
                                  {barObj.percentage}%
                                </span>
                              </div>
                              <div className="h-1.5 overflow-hidden rounded-full bg-background border border-border">
                                <motion.div
                                  className="h-full w-full origin-left rounded-full bg-primary"
                                  initial={{ scaleX: 0 }}
                                  animate={{ scaleX: barObj.percentage / 100 }}
                                  transition={
                                    shouldReduceMotion
                                      ? { duration: 0 }
                                      : { duration: 0.45, ease: EDITORIAL_EASE }
                                  }
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {step.id === 'proof' && (
                      <div className="rounded-xl border border-border bg-[#ffffff] text-[#1f1b16] p-5 space-y-3 shadow-card">
                        <div className="flex items-center justify-between border-b border-[#e3ddd2] pb-2.5">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-[#6b6257]">
                            A4 Print Proof · 210 × 297 mm
                          </span>
                          <span className="font-mono text-[10px] text-[#8a5e14]">
                            UTF-8 Vector Layer Valid
                          </span>
                        </div>
                        <div className="font-display text-lg font-medium">{mode.candidate}</div>
                        <ul className="space-y-1.5">
                          {mode.bullets.slice(0, 2).map((b, i) => (
                            <li key={i} className="text-xs text-[#2d2721] flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#8a5e14] shrink-0" />
                              <span>{b}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="border-t border-border pt-4 grid gap-3 sm:grid-cols-2 text-xs">
                      <div className="flex items-start gap-2.5">
                        <Check className="h-4 w-4 text-primary-text shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <div className="font-medium text-foreground">Standard heading order</div>
                          <p className="text-muted mt-0.5 leading-relaxed">
                            Contact, Summary, Experience, Skills, and Education nodes cleanly indexed.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-2.5">
                        <Check className="h-4 w-4 text-primary-text shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <div className="font-medium text-foreground">Real A4 line wraps</div>
                          <p className="text-muted mt-0.5 leading-relaxed">
                            Deferred preview updates prevent page-break surprises during PDF export.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="pt-1 flex flex-col sm:flex-row gap-3">
                      <Link
                        to={user ? '/builder' : '/auth'}
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover transition-colors"
                      >
                        <span>Open Workspace Builder</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                      <Link
                        to="/templates"
                        className="inline-flex items-center justify-center rounded-lg border border-border bg-card px-5 py-2.5 text-sm font-medium text-foreground hover:bg-surface-hover transition-colors"
                      >
                        Browse Template Gallery
                      </Link>
                    </div>
                  </div>
                </SpatialTiltSurface>
              )}
            />
          </div>
        </section>

        {/* Templates — Scroll-Spread Deck + Swipeable Carousel */}
        <section
          id="templates"
          style={{ scrollMarginTop: '6rem' }}
          aria-label="Template styles"
          className="px-4 pb-24 sm:px-6 lg:px-8"
        >
          <div className="max-w-7xl mx-auto space-y-10">
            <ScrollHairlineRule label="PLATE 03 · SPECIMEN ARCHIVE" meta="9 A4 PRESETS" />
            <div className="relative flex items-end justify-between gap-6">
              <SectionHeader
                eyebrow="Layouts"
                title="Clean templates with steady vertical rhythm"
                desc="Three stacked proof presets fan apart as you scroll, paired with a swipeable deck across all six styles."
                alignment="left"
              />
              <ParallaxPlateNumeral number="03" className="hidden lg:block shrink-0" />
            </div>

            {/* Scroll-linked spreading 3-sheet deck */}
            <div className="space-y-4">
              <ScrollSpreadDeck
                cards={signatureDeckCards}
                activeIndex={selectedDeckIndex}
                onSelectCard={setSelectedDeckIndex}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card shadow-card px-4 py-2.5 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-[11px] text-primary-text shrink-0">
                    Active proof · {SIGNATURE_TEMPLATES[selectedDeckIndex]?.name}
                  </span>
                  <span className="hidden sm:inline text-muted truncate">
                    — {SIGNATURE_TEMPLATES[selectedDeckIndex]?.tag}
                  </span>
                </div>
                <Link to="/templates" className="font-mono text-[11px] text-primary-text hover:underline shrink-0">
                  Inspect live sheets →
                </Link>
              </div>
            </div>

            {/* Swipeable & draggable template carousel */}
            <div className="pt-2 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs text-muted">
                  All preset layouts · Swipe or drag horizontally
                </span>
                <Link to="/templates" className="text-xs font-medium text-primary-text hover:underline shrink-0 whitespace-nowrap">
                  Full Template Gallery →
                </Link>
              </div>

              <InteractiveCarousel
                ariaLabel="Resume template showcase"
                desktopCols={3}
                tabletCols={2}
                mobileCols={1}
              >
                {TEMPLATE_SHOWCASE.map((tmpl) => (
                  <Link
                    key={tmpl.name}
                    to="/templates"
                    className="group h-full rounded-xl border border-border bg-card p-5 flex flex-col justify-between gap-4 hover:border-primary/45 transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-medium text-foreground group-hover:text-primary-text transition-colors">
                          {tmpl.name}
                        </h3>
                        <span className="rounded-md border border-border bg-surface px-2 py-0.5 font-mono text-[11px] text-muted">
                          {tmpl.tag}
                        </span>
                      </div>
                      <p className="text-xs text-muted leading-relaxed">{tmpl.desc}</p>

                      <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2">
                        <div className="h-1.5 w-full rounded-full bg-border/50 overflow-hidden">
                          <div className={`h-full rounded-full bg-primary/70 ${tmpl.activePct}`} />
                        </div>
                        <div className="h-1.5 w-5/6 rounded-full bg-border/60" />
                        <div className="h-1.5 w-4/6 rounded-full bg-border/40" />
                      </div>
                    </div>

                    <div className="pt-1 flex items-center justify-between text-xs font-medium text-muted group-hover:text-foreground transition-colors">
                      <span>Preview template</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                    </div>
                  </Link>
                ))}
              </InteractiveCarousel>
            </div>
          </div>
        </section>

        {/* ATS Check — Unboxed Hairline Spec List + Spatial Readout */}
        <section
          id="ats"
          style={{ scrollMarginTop: '6rem' }}
          aria-label="ATS check overview"
          className="px-4 pb-24 sm:px-6 lg:px-8"
        >
          <div className="max-w-7xl mx-auto space-y-10">
            <ScrollHairlineRule label="PLATE 04 · PARSER AUDIT" meta="UTF-8 TEXT VERIFIED" />
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 items-start">
            <div className="min-w-0 space-y-6">
              <SectionHeader
                eyebrow="ATS verification"
                title="Catch formatting and keyword issues early"
                desc="Automated screening parsers rely on straightforward structure. Check ordering, section labels, and missing terms before you apply."
                alignment="left"
              />

              <ul className="border-t border-border divide-y divide-border">
                {[
                  { title: 'Reading order intact', detail: 'Predictable single-flow DOM tree without broken multi-column table traps.' },
                  { title: 'Standard parser labels', detail: 'Clear Experience, Education, and Skills headers recognized consistently.' },
                  { title: 'Vector PDF text layer', detail: 'Searchable UTF-8 text preserved directly inside every exported PDF sheet.' },
                  { title: 'Gap highlighting', detail: 'Target job description terms surfaced where wording alignment helps.' },
                ].map((item, idx) => (
                  <li key={item.title} className="py-3.5 flex items-start gap-3">
                    <span className="font-mono text-xs text-primary-text tabular-nums mt-0.5 shrink-0">
                      0{idx + 1}
                    </span>
                    <div>
                      <div className="text-sm font-medium text-foreground">{item.title}</div>
                      <p className="text-xs text-muted mt-0.5 leading-relaxed">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <SpatialTiltSurface maxTilt={1.6}>
              <EditorialReveal delay={0.08} className="rounded-2xl border border-border bg-card p-5 sm:p-7 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-[11px] text-muted">Live breakdown · {mode.key}</div>
                    <h3 className="font-display text-2xl font-normal text-foreground mt-0.5">Instant check metrics</h3>
                  </div>
                  <SegmentedTabs
                    tabs={modeTabs}
                    value={modeKey}
                    onChange={setModeKey}
                    ariaLabel="Filter ATS check role metrics"
                  />
                </div>

                <div className="space-y-3">
                  {[
                    { label: 'Parser Readability', metric: mode.metrics.ats, desc: 'Heading, contact line & chronological accuracy', Icon: ShieldCheck },
                    { label: 'Impact Specificity', metric: mode.metrics.impact, desc: 'Clear action verbs and concrete project outcomes', Icon: Sparkles },
                    { label: 'Visual Balance', metric: mode.metrics.clarity, desc: 'Whitespace, scannability & length budget', Icon: Crown },
                  ].map((obj) => {
                    const IndicatorIcon = obj.Icon
                    return (
                      <div key={obj.label} className="rounded-xl border border-border bg-surface p-3.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-card border border-border text-primary-text">
                              <IndicatorIcon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div>
                              <h4 className="text-xs font-medium text-foreground">{obj.label}</h4>
                              <p className="text-[11px] text-muted">{obj.desc}</p>
                            </div>
                          </div>
                          <span className="text-sm font-mono font-medium text-foreground tabular-nums">{obj.metric}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-background border border-border overflow-hidden">
                          <motion.div
                            className="h-full w-full origin-left rounded-full bg-primary"
                            initial={{ scaleX: 0 }}
                            whileInView={{ scaleX: obj.metric / 100 }}
                            viewport={{ once: true, amount: 0.3 }}
                            animate={{ scaleX: obj.metric / 100 }}
                            transition={
                              shouldReduceMotion
                                ? { duration: 0 }
                                : { duration: 0.45, ease: EDITORIAL_EASE }
                            }
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>

                <div className="border-t border-border pt-4 space-y-2 text-xs text-muted">
                  <div className="font-mono text-[11px] text-foreground">Suggested next edits</div>
                  <p>– Add measurable scale or latency outcomes to top two roles where applicable.</p>
                  <p>– Place primary domain stack keywords naturally in your skills summary.</p>
                </div>

              <div className="flex flex-col sm:flex-row gap-3">
                  <Link
                    to={user ? '/builder' : '/auth'}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover transition-colors"
                  >
                    <span>Check ATS Score</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/plans"
                    className="inline-flex items-center justify-center rounded-lg border border-border bg-card px-5 py-2.5 text-sm font-medium text-foreground hover:bg-surface-hover transition-colors"
                  >
                    View Plans &amp; Pricing
                  </Link>
                </div>
              </EditorialReveal>
            </SpatialTiltSurface>
          </div>
          </div>
        </section>

        {/* Workflows — Swipeable Editorial Pull-Quote Slips */}
        <section
          id="testimonials"
          style={{ scrollMarginTop: '6rem' }}
          aria-label="Example candidate workflows"
          className="px-4 pb-24 sm:px-6 lg:px-8"
        >
          <div className="max-w-7xl mx-auto space-y-10">
            <SectionHeader
              eyebrow="Workflows"
              title="Practical ways candidates use Resume PRO"
              desc="Swipe or step through real tailoring workflows for product, engineering, and design applications."
            />

            <InteractiveCarousel
              ariaLabel="Candidate workflow notes"
              desktopCols={3}
              tabletCols={2}
              mobileCols={1}
            >
              {WORKFLOW_NOTES.map((item) => (
                <div
                  key={item.persona}
                  className="h-full rounded-xl border border-border border-t-2 border-t-primary/70 bg-card shadow-card px-5 pt-5 pb-6 flex flex-col justify-between space-y-4"
                >
                  <p className="text-sm text-foreground/90 leading-relaxed">
                    &ldquo;{item.quote}&rdquo;
                  </p>
                  <div className="pt-3 border-t border-border/70 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-foreground">{item.persona}</span>
                    <span className="font-mono text-[11px] text-primary-text">{item.focus}</span>
                  </div>
                </div>
              ))}
            </InteractiveCarousel>
          </div>
        </section>

        {/* Pricing — Asymmetric Elevated Pro Focus */}
        <section
          id="pricing"
          style={{ scrollMarginTop: '6rem' }}
          aria-label="Plans and pricing"
          className="px-4 pb-24 sm:px-6 lg:px-8"
        >
          <div className="max-w-7xl mx-auto space-y-10">
            <ScrollHairlineRule label="PLATE 05 · EDITIONS & PRICING" meta="INR" />
            <div className="relative flex items-end justify-between gap-6">
              <SectionHeader
                eyebrow="Plans"
                title="Start free. Add Premium when you need more."
                desc="Free is ₹0. Premium Monthly is ₹49 for 30 days or Premium Yearly is ₹499 for 365 days. Neither purchase auto-renews."
                alignment="left"
              />
              <ParallaxPlateNumeral number="05" className="hidden lg:block shrink-0" />
            </div>

            <StaggerGrid stagger={0.06} className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 items-stretch">
              {[
                {
                  id: 'FREE',
                  name: 'Free',
                  price: '₹0',
                  period: '/ forever',
                  desc: 'Get started with ATS-safe resume building.',
                  highlight: false,
                  features: [
                    'Up to 3 cloud-saved resumes',
                    'Free ATS-safe templates',
                    'Live split-screen A4 preview',
                    '10 AI assistant requests per day',
                  ],
                },
                {
                  id: 'PRO_MONTHLY',
                  name: 'Premium Monthly',
                  price: '₹49',
                  period: '/ 30 days',
                  desc: '30 days of Premium access; one-time purchase, no auto-renewal.',
                  highlight: true,
                  features: [
                    'Unlimited cloud-saved resumes',
                    'All Free and Premium templates',
                    '150 AI assistant requests per day',
                    'Resume snapshots and restore',
                  ],
                },
                {
                  id: 'PRO_YEARLY',
                  name: 'Premium Yearly',
                  price: '₹499',
                  period: '/ 365 days',
                  desc: '365 days of Premium access; one-time purchase, no auto-renewal.',
                  highlight: false,
                  features: [
                    'Everything in Premium Monthly for 365 days',
                    'Unlimited cloud-saved resumes',
                    'All Free and Premium templates',
                    '150 AI assistant requests per day',
                  ],
                },
              ].map((tier) => {
                const catalogPlan = publicPlans?.find((plan) => plan.id === tier.id)
                const price = catalogPlan
                  ? `${catalogPlan.symbol || '₹'}${Number(catalogPlan.amountMajor).toLocaleString('en-IN')}`
                  : tier.price
                const period = catalogPlan?.billingCycle === 'forever'
                  ? '/ Forever'
                  : catalogPlan?.durationDays
                    ? `/ ${catalogPlan.durationDays} days`
                    : tier.period
                return (
                  <StaggerItem
                    key={tier.id}
                    className={`rounded-2xl border bg-card p-6 flex flex-col justify-between transition-colors ${
                      tier.highlight
                        ? 'border-primary/70 border-t-4 border-t-primary shadow-card-hover lg:-my-2'
                        : 'border-border shadow-card'
                    }`}
                  >
                    <div className="space-y-5">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs text-muted">{catalogPlan?.name || tier.name}</span>
                          {tier.highlight && (
                            <span className="rounded-md bg-primary/10 border border-primary/25 px-2 py-0.5 text-[11px] font-medium text-primary-text">
                              Most Popular
                            </span>
                          )}
                        </div>
                        <div className="mt-2 flex items-baseline gap-1.5">
                          <span className="text-4xl font-semibold text-foreground tracking-tight tabular-nums">
                            {price}
                          </span>
                          <span className="text-xs text-muted">{period}</span>
                        </div>
                        <p className="mt-2 text-xs text-muted leading-relaxed">{tier.desc}</p>
                      </div>

                      <ul className="space-y-2.5 pt-4 border-t border-border">
                        {tier.features.map((featureString) => (
                          <li key={featureString} className="flex items-start gap-2.5 text-xs text-foreground/90 leading-relaxed">
                            <Check className="h-4 w-4 text-primary-text shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{featureString}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-6">
                      <Link
                        to={tier.id === 'FREE' ? (user ? '/builder' : '/auth') : '/plans'}
                        className={`w-full inline-flex items-center justify-center rounded-lg px-5 py-2.5 text-sm font-medium transition-[background-color,transform] duration-150 active:scale-[0.98] ${
                          tier.highlight
                            ? 'bg-primary text-primary-foreground hover:bg-primary-hover'
                            : 'border border-border bg-card text-foreground hover:bg-surface-hover'
                        }`}
                      >
                        {tier.highlight ? 'View Premium plans' : tier.id === 'FREE' && !user ? 'Sign in to start' : 'Start Free in Builder'}
                      </Link>
                    </div>
                  </StaggerItem>
                )
              })}
            </StaggerGrid>
          </div>
        </section>

        {/* FAQ — Interactive Expandable Accordions */}
        <section
          id="faq"
          style={{ scrollMarginTop: '6rem' }}
          aria-label="Frequently asked questions"
          className="px-4 pb-24 sm:px-6 lg:px-8"
        >
          <div className="max-w-4xl mx-auto">
            <SectionHeader
              eyebrow="FAQ"
              title="Common questions"
              desc="Quick answers about PDF exports, ATS checks, and account plans."
            />

            <div className="mt-10 space-y-3">
              {PRESET_FAQS.map((faqItem, idx) => (
                <AccordionItem
                  key={faqItem.q}
                  index={idx}
                  question={faqItem.q}
                  answer={faqItem.a}
                  isOpen={openFaqIdx === idx}
                  onToggle={() => setOpenFaqIdx((prev) => (prev === idx ? -1 : idx))}
                />
              ))}
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section
          id="cta"
          style={{ scrollMarginTop: '6rem' }}
          aria-label="Get started"
          className="px-4 pb-12 sm:px-6 lg:px-8"
        >
          <EditorialReveal className="max-w-7xl mx-auto rounded-2xl border border-border border-t-2 border-t-primary/70 bg-card shadow-card p-6 sm:p-10">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="space-y-2">
                <div className="font-mono text-xs text-primary-text">Get started</div>
                <h2 className="font-display text-3xl sm:text-4xl font-normal tracking-tight text-foreground">
                  Ready to draft your next resume?
                </h2>
                <p className="max-w-xl text-sm text-muted leading-relaxed">
                  Open the workspace, pick a layout, and export a clean A4 resume whenever you are ready to apply.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 shrink-0 self-start lg:self-center w-full sm:w-auto">
                <Link
                  to={user ? '/select' : '/auth'}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary-hover transition-[background-color,transform] duration-150 active:scale-[0.98]"
                >
                  <span>{user ? 'Go to Dashboard' : 'Start Free Account'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>

                <Link
                  to="/plans"
                  className="inline-flex items-center justify-center rounded-lg border border-border bg-card px-6 py-3 text-sm font-medium text-foreground hover:bg-surface-hover transition-[background-color,transform] duration-150 active:scale-[0.98]"
                >
                  Compare Plans
                </Link>
              </div>
            </div>
          </EditorialReveal>
        </section>
      </div>
    </div>
  )
}
