import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Github, Linkedin, Twitter, Youtube, ShieldCheck, CreditCard, Lock, Eye, Loader2 } from 'lucide-react'
import { apiSubscribe } from '../lib/api.js'
import { useToasts } from '../lib/toastStore.js'

const BRAND = {
  name: 'Resume PRO',
  description:
    'Create professional, ATS-optimized resumes and cover letters in minutes with our AI-powered builder. Designed to help you land your dream job.',
}

const SOCIAL = [
  {
    key: 'linkedin',
    label: 'LinkedIn',
    to: 'https://www.linkedin.com/',
    Icon: Linkedin,
    ariaLabel: 'Resume PRO on LinkedIn (opens in new tab)',
  },
  {
    key: 'github',
    label: 'GitHub',
    to: 'https://github.com/',
    Icon: Github,
    ariaLabel: 'Resume PRO on GitHub (opens in new tab)',
  },
  {
    key: 'twitter',
    label: 'X (Twitter)',
    to: 'https://x.com/',
    Icon: Twitter,
    ariaLabel: 'Resume PRO on X (opens in new tab)',
  },
  {
    key: 'youtube',
    label: 'YouTube',
    to: 'https://www.youtube.com/',
    Icon: Youtube,
    ariaLabel: 'Resume PRO on YouTube (opens in new tab)',
  },
]

const FOOTER_SECTIONS = [
  {
    title: 'Product',
    items: [
      { label: 'Resume Builder', to: '/builder' },
      { label: 'Templates', to: '/templates' },
      { label: 'Premium Features', to: '/premium/dashboard' },
      { label: 'AI Assistant', to: '/resume-builder' },
      { label: 'Export to PDF', to: '/normal/download' },
      { label: 'Plans', to: '/plans' },
    ],
  },
  {
    title: 'Company',
    items: [
      { label: 'About Us', to: '/about' },
      { label: 'Contact Us', to: '/contact' },
      { label: 'Latest Blog', to: '/blog' },
      { label: 'Careers', to: '/careers' },
      { label: 'Press Kit', to: '/blog' },
    ],
  },
  {
    title: 'Resources',
    items: [
      { label: 'Help Center', to: '/help-center' },
      { label: 'Documentation', to: '/documentation' },
      { label: 'Builder Guides', to: '/help-center' },
      { label: 'FAQs', to: '/faq' },
      { label: 'Developer API', to: '/documentation' },
    ],
  },
  {
    title: 'Legal',
    items: [
      { label: 'Privacy Policy', to: '/privacy' },
      { label: 'Terms of Service', to: '/terms' },
      { label: 'Cookie Policy', to: '/cookie' },
      { label: 'Refund Policy', to: '/refund' },
      { label: 'Security Policy', to: '/security' },
    ],
  },
]

function FooterListColumn({ title, items }) {
  return (
    <section aria-labelledby={`footer-col-${title}`} className="flex flex-col min-w-0">
      <h3
        id={`footer-col-${title}`}
        className="text-xs font-medium text-foreground mb-3"
      >
        {title}
      </h3>
      <ul className="space-y-1.5 text-sm">
        {items.map((l) => (
          <li key={l.label}>
            {l.to.startsWith('http') ? (
              <a
                href={l.to}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[36px] text-muted hover:text-foreground inline-flex items-center transition-colors duration-150 focus-visible:outline-none focus-visible:text-foreground"
              >
                {l.label}
              </a>
            ) : (
              <Link
                to={l.to}
                className="min-h-[36px] text-muted hover:text-foreground inline-flex items-center transition-colors duration-150 focus-visible:outline-none focus-visible:text-foreground"
              >
                {l.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function Footer() {
  const [subEmail, setSubEmail] = useState('')
  const [subLoading, setSubLoading] = useState(false)
  const [subStatus, setSubStatus] = useState(null)
  const { addToast } = useToasts()

  const handleSubscribe = async (e) => {
    e.preventDefault()
    const clean = subEmail.trim()
    if (!clean) return
    setSubLoading(true)
    setSubStatus(null)
    try {
      const res = await apiSubscribe({ email: clean })
      setSubStatus({ type: 'success', text: res?.message || 'Subscribed successfully!' })
      setSubEmail('')
      addToast('success', 'Subscribed', res?.message || 'You are subscribed to updates.')
    } catch (err) {
      const msg = err?.message || 'Subscription failed.'
      setSubStatus({ type: 'error', text: msg })
      addToast('error', 'Subscription failed', msg)
    } finally {
      setSubLoading(false)
    }
  }

  return (
    <footer className="relative mt-16 sm:mt-24 border-t border-border bg-card print-hide">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top Section: Brand + Newsletter */}
        <div className="py-10 sm:py-14 grid gap-8 sm:gap-12 lg:grid-cols-12 items-start">
          <div className="lg:col-span-6 flex flex-col justify-between">
            <div>
              {/* Brand Logo */}
              <div className="flex items-center gap-3">
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-surface-elevated border border-border p-1.5">
                  <img src="/resumePro.png" alt="Resume PRO" className="h-full w-full object-contain" />
                </div>
                <div className="text-base font-medium tracking-tight text-foreground">
                  {BRAND.name}
                </div>
              </div>

              {/* Description */}
              <p className="mt-4 max-w-md text-sm leading-relaxed text-muted">
                {BRAND.description}
              </p>
            </div>

            {/* Social Icons */}
            <div className="flex items-center gap-2 mt-6 sm:mt-8">
              {SOCIAL.map(({ key, to, Icon, ariaLabel }) => (
                <a
                  key={key}
                  href={to}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface-elevated text-muted hover:text-foreground hover:bg-surface-hover transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  aria-label={ariaLabel}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-xl border border-border bg-surface p-5 sm:p-6">
              <h3 className="text-sm font-medium text-foreground">Product updates</h3>
              <p className="mt-1.5 text-xs text-muted leading-relaxed max-w-md">
                Receive new resume template releases and formatting notes by email
              </p>

              <form
                className="mt-4 flex flex-col sm:flex-row gap-2.5"
                onSubmit={handleSubscribe}
                aria-label="Newsletter subscription"
              >
                <div className="relative flex-grow min-w-0">
                  <label className="sr-only" htmlFor="newsletter-email">
                    Email address
                  </label>
                  <input
                    id="newsletter-email"
                    name="email"
                    type="email"
                    required
                    value={subEmail}
                    onChange={(e) => setSubEmail(e.target.value)}
                    disabled={subLoading}
                    inputMode="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    className="w-full min-h-[44px] rounded-lg border border-input bg-card px-3.5 py-2 text-base sm:text-sm text-foreground placeholder:text-muted/80 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors duration-150 disabled:opacity-60"
                  />
                </div>
                <button
                  type="submit"
                  disabled={subLoading}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 shrink-0"
                >
                  {subLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                  {subLoading ? 'Subscribing' : 'Subscribe'}
                </button>
              </form>

              {subStatus && (
                <div
                  role={subStatus.type === 'error' ? 'alert' : 'status'}
                  className={`mt-2.5 text-xs font-medium ${
                    subStatus.type === 'success'
                      ? 'text-success'
                      : 'text-error'
                  }`}
                >
                  {subStatus.text}
                </div>
              )}

              <div className="mt-3 text-xs text-muted">
                Unsubscribe anytime.
              </div>
            </div>
          </div>
        </div>

        {/* Middle Section: Links Grid */}
        <div className="border-t border-border py-10 sm:py-12">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-8">
            {FOOTER_SECTIONS.map((sec) => (
              <FooterListColumn key={sec.title} title={sec.title} items={sec.items} />
            ))}
          </div>
        </div>

        {/* Bottom Section: Security Badges & Legal Info */}
        <div className="border-t border-border py-8 pb-20 sm:pb-16">
          {/* Trust Badges */}
          <div className="grid gap-3 sm:gap-4 grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Transport encryption', desc: 'HTTPS across sessions', Icon: Lock },
              { label: 'Razorpay checkout', desc: 'Verified INR billing', Icon: CreditCard },
              { label: 'Isolated document storage', desc: 'Per-user access rules', Icon: ShieldCheck },
              { label: 'Data portability', desc: 'Export PDF or DOCX anytime', Icon: Eye },
            ].map((t) => (
              <div
                key={t.label}
                className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3.5"
              >
                <div className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-elevated text-muted">
                  <t.Icon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-foreground">{t.label}</div>
                  <div className="text-xs text-muted mt-0.5">{t.desc}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Copyright & Meta Links */}
          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-t border-border pt-6">
            <div className="text-xs text-muted tabular-nums">
              © {new Date().getFullYear()} Resume PRO
            </div>
            <nav aria-label="Footer bottom links" className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted">
              <Link className="hover:text-foreground transition-colors duration-150 py-1" to="/">
                Home
              </Link>
              <Link className="hover:text-foreground transition-colors duration-150 py-1" to="/plans">
                Plans
              </Link>
              <Link className="hover:text-foreground transition-colors duration-150 py-1" to="/faq">
                FAQ
              </Link>
              <Link className="hover:text-foreground transition-colors duration-150 py-1" to="/contact">
                Contact
              </Link>
            </nav>
          </div>
        </div>
      </div>
    </footer>
  )
}
