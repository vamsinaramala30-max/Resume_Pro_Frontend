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
      { label: 'Resume Builder', to: '/select' },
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
    <section aria-labelledby={`footer-col-${title}`} className="flex flex-col">
      <h3
        id={`footer-col-${title}`}
        className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted/85 mb-4"
      >
        {title}
      </h3>
      <ul className="space-y-3 text-sm">
        {items.map((l) => (
          <li key={l.label}>
            {l.to.startsWith('http') ? (
              <a
                href={l.to}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted hover:text-primary hover:translate-x-1 inline-flex items-center transition-all duration-300 ease-out focus:outline-none focus-visible:text-primary"
              >
                {l.label}
              </a>
            ) : (
              <Link
                to={l.to}
                className="text-muted hover:text-primary hover:translate-x-1 inline-flex items-center transition-all duration-300 ease-out focus:outline-none focus-visible:text-primary"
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
    <footer className="relative mt-24 border-t border-border bg-card/85 backdrop-blur-md overflow-hidden">
      {/* Decorative premium gradient glow */}
      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[150px] bg-[radial-gradient(ellipse_60%_70%_at_50%_0%,rgba(197,160,89,0.08),transparent_70%)]" />

      <div className="mx-auto max-w-7xl px-6 sm:px-8 lg:px-12 relative z-10">
        {/* Top Section: Brand + Newsletter */}
        <div className="py-14 grid gap-12 lg:grid-cols-12 items-start">
          <div className="lg:col-span-6 flex flex-col justify-between">
            <div>
              {/* Brand Logo */}
              <div className="flex items-center gap-3">
                <div className="relative group">
                  <div className="absolute -inset-0.5 bg-gradient-to-r from-primary to-amber-500 rounded-xl blur opacity-30 group-hover:opacity-55 transition duration-500"></div>
                  <div className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl bg-surface border border-border text-primary font-bold text-lg shadow-inner">
                    R
                  </div>
                </div>
                <div>
                  <div className="text-lg font-extrabold tracking-tight text-foreground">
                    {BRAND.name}
                  </div>
                  <div className="text-[9px] font-bold tracking-[0.25em] text-primary uppercase">
                    Premium Builder
                  </div>
                </div>
              </div>

              {/* Description */}
              <p className="mt-5 max-w-md text-sm leading-relaxed text-muted">
                {BRAND.description}
              </p>
            </div>

            {/* Social Icons */}
            <div className="flex items-center gap-3 mt-8">
              {SOCIAL.map(({ key, label, to, Icon, ariaLabel }) => (
                <a
                  key={key}
                  href={to}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-elevated text-muted hover:text-primary hover:border-primary/30 hover:bg-primary/5 transition-all duration-300 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                  aria-label={ariaLabel}
                >
                  <Icon className="h-4 w-4 transition-transform duration-300 group-hover:scale-110" />
                </a>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-2xl border border-border bg-card/30 p-6 sm:p-8 backdrop-blur-xl">
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-3xl pointer-events-none" />
              
              <h3 className="text-sm font-bold text-foreground tracking-tight">Stay updated</h3>
              <p className="mt-1.5 text-xs text-muted leading-relaxed max-w-md">
                Get the latest resume templates, ATS optimization tips, and feature updates directly in your inbox.
              </p>

              <form
                className="mt-5 flex flex-col sm:flex-row gap-3"
                onSubmit={handleSubscribe}
                aria-label="Newsletter subscription"
              >
                <div className="relative flex-grow">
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
                    placeholder="Enter your email"
                    className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted/80 outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/30 transition-all duration-300 disabled:opacity-60"
                  />
                </div>
                <button
                  type="submit"
                  disabled={subLoading}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-amber-500 px-5 py-2.5 text-sm font-semibold text-primary-foreground transition duration-300 hover:brightness-110 hover:shadow-lg hover:shadow-primary/15 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary disabled:opacity-60"
                >
                  {subLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {subLoading ? 'Subscribing...' : 'Subscribe'}
                </button>
              </form>

              {subStatus && (
                <div className={`mt-2 text-xs font-medium ${subStatus.type === 'success' ? 'text-emerald-500' : 'text-rose-400'}`}>
                  {subStatus.text}
                </div>
              )}

              <div className="mt-3 text-[10px] text-muted">
                We respect your inbox. Unsubscribe anytime.
              </div>
            </div>
          </div>
        </div>

        {/* Middle Section: Links Grid */}
        <div className="border-t border-border py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {FOOTER_SECTIONS.map((sec) => (
              <FooterListColumn key={sec.title} title={sec.title} items={sec.items} />
            ))}
          </div>
        </div>

        {/* Bottom Section: Security Badges & Legal Info */}
        <div className="border-t border-border py-8 pb-12">
          {/* Trust Badges */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'SSL Secured', desc: '256-bit encryption', Icon: Lock },
              { label: 'Razorpay Secure', desc: '100% safe transactions', Icon: CreditCard },
              { label: 'Data Encrypted', desc: 'Secure cloud hosting', Icon: ShieldCheck },
              { label: 'GDPR Compliant', desc: 'Full user privacy control', Icon: Eye },
            ].map((t) => (
              <div
                key={t.label}
                className="flex items-center gap-3.5 rounded-xl border border-border bg-card/20 p-3.5 backdrop-blur-sm hover:border-border hover:bg-surface-elevated transition-all duration-300"
              >
                <div className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary/5 text-primary">
                  <t.Icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-foreground">{t.label}</div>
                  <div className="text-[10px] text-muted mt-0.5">{t.desc}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Copyright & Meta Links */}
          <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-t border-border pt-6">
            <div className="text-xs text-muted">
              © {new Date().getFullYear()} Resume PRO. All Rights Reserved.
            </div>
            <nav aria-label="Footer bottom links" className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted">
              <Link className="hover:text-primary transition-colors duration-300 focus:outline-none" to="/">
                Home
              </Link>
              <Link className="hover:text-primary transition-colors duration-300 focus:outline-none" to="/plans">
                Plans
              </Link>
              <Link className="hover:text-primary transition-colors duration-300 focus:outline-none" to="/faq">
                FAQ
              </Link>
              <Link className="hover:text-primary transition-colors duration-300 focus:outline-none" to="/contact">
                Contact
              </Link>
            </nav>
          </div>
        </div>
      </div>
    </footer>
  )
}
