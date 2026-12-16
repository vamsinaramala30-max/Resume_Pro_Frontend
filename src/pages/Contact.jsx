import { useState, useEffect } from 'react'
import { Mail, Phone, MapPin, MessageCircle, Send, Loader2, CheckCircle, XCircle, Clock } from 'lucide-react'
import { useSeo, injectJsonLd } from '../lib/seo.js'
import { apiSendContact } from '../lib/api.js'

const WHATSAPP_NUMBER = import.meta.env.VITE_WHATSAPP_NUMBER || ''
const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || 'support@resumepro.app'

const SUBJECTS = ['General Inquiry', 'Technical Support', 'Billing Question', 'Feature Request', 'Partnership', 'Other']
const MESSAGE_MAX = 4000
const EMPTY_FORM = { name: '', email: '', phone: '', subject: '', message: '' }

const contactInfo = [
  { icon: Mail, label: 'Email', value: SUPPORT_EMAIL, href: `mailto:${SUPPORT_EMAIL}` },
  ...(WHATSAPP_NUMBER
    ? [{ icon: Phone, label: 'WhatsApp', value: `+${WHATSAPP_NUMBER}`, href: `https://wa.me/${WHATSAPP_NUMBER}?text=Hello, I want to contact you.` }]
    : []),
  { icon: MapPin, label: 'Location', value: 'India', href: null },
]

// Same rules as the server, so people see problems before sending.
function validate(form) {
  const errors = {}
  const name = form.name.trim()
  const email = form.email.trim()
  const subject = form.subject.trim()
  const message = form.message.trim()

  if (!name) errors.name = 'Please enter your name.'
  else if (name.length < 2) errors.name = 'Name must be at least 2 characters.'

  if (!email) errors.email = 'Please enter your email address.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Please enter a valid email address.'

  if (form.phone && !/^[+]?[\d\s-]{10,}$/.test(form.phone.trim())) errors.phone = 'Please enter a valid phone number, or leave it empty.'

  if (!subject) errors.subject = 'Please choose a subject.'

  if (!message) errors.message = 'Please write a message.'
  else if (message.length < 10) errors.message = 'Message must be at least 10 characters.'

  return errors
}

// The server escapes everything it sends in email, so only control characters are removed here.
const clean = (value) => value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim()

const inputClass = (hasError) =>
  `w-full min-h-[44px] rounded-xl border bg-surface-elevated px-4 py-3 text-base sm:text-sm text-foreground placeholder-muted outline-none transition duration-200 focus:ring-2 disabled:opacity-60 ${hasError ? 'border-error focus:border-error focus:ring-error/20' : 'border-border focus:border-primary focus:ring-primary/20'
  }`

function Field({ id, label, required, hint, error, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 flex items-baseline justify-between text-sm font-semibold text-foreground">
        <span>
          {label} {required ? <span className="text-error" aria-hidden="true">*</span> : <span className="font-normal text-muted-foreground">(optional)</span>}
        </span>
        {hint ? <span className="text-xs font-normal text-muted-foreground">{hint}</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-xs font-medium text-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export default function Contact() {
  const [formData, setFormData] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [status, setStatus] = useState({ type: null, message: '' })

  useSeo({
    title: 'Contact Us | Resume PRO',
    description: "Get in touch with Resume PRO. We're here to help with any questions about our resume builder, subscriptions, or support.",
    canonicalUrl: typeof window !== 'undefined' ? window.location?.href : '',
    openGraph: {
      title: 'Contact Us | Resume PRO',
      description: 'Get in touch with Resume PRO for support and inquiries.',
      type: 'website',
    },
  })

  useEffect(() => {
    injectJsonLd('contact-jsonld', {
      '@context': 'https://schema.org',
      '@type': 'ContactPage',
      name: 'Contact Resume PRO',
      description: 'Contact page for Resume PRO support',
      publisher: { '@type': 'Organization', name: 'Resume PRO' },
    })
  }, [])

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isSubmitting) return
    setStatus({ type: null, message: '' })

    const found = validate(formData)
    setErrors(found)
    const firstInvalid = Object.keys(found)[0]
    if (firstInvalid) {
      document.getElementById(firstInvalid)?.focus()
      return
    }

    setIsSubmitting(true)
    try {
      await apiSendContact({
        name: clean(formData.name),
        email: clean(formData.email),
        phone: clean(formData.phone),
        subject: clean(formData.subject),
        message: clean(formData.message),
      })
      // Only reached when the server confirmed that the message was delivered.
      setFormData(EMPTY_FORM)
      setStatus({ type: 'success', message: "Thank you! Your message was sent. We'll reply by email soon." })
    } catch (error) {
      setStatus({
        type: 'error',
        message: error?.status
          ? error.message || 'Your message could not be sent. Please try again.'
          : 'Could not reach the server. Check your connection and try again.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const fieldProps = (id) => ({
    id,
    name: id,
    value: formData[id],
    onChange: handleChange,
    disabled: isSubmitting,
    className: inputClass(Boolean(errors[id])),
    'aria-invalid': errors[id] ? 'true' : undefined,
    'aria-describedby': errors[id] ? `${id}-error` : undefined,
  })

  return (
    <div className="px-4 py-6 sm:py-10 pb-20 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="text-center">
          <div className="font-mono text-xs text-primary-text mb-2">Support</div>
          <h1 className="font-display text-3xl sm:text-5xl font-normal text-foreground">
            Contact Us
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-base text-muted">
            Questions about your resume, your plan, or a problem? Send us a message and we will reply by email.
          </p>
        </header>

        <div className="mt-10 grid gap-8 lg:grid-cols-5">
          <section className="min-w-0 lg:col-span-3" aria-labelledby="contact-form-heading">
            <div className="rounded-2xl border border-border bg-card p-5 sm:p-8 shadow-card min-w-0">
              <h2 id="contact-form-heading" className="text-xl font-medium text-foreground">Send us a message</h2>
              <p className="mt-1 text-sm text-muted-foreground">Fields marked <span className="text-error">*</span> are required.</p>

              {status.type === 'success' ? (
                <div className="mt-6 rounded-2xl border border-green-400/30 bg-green-400/10 p-6 text-center" role="status">
                  <CheckCircle className="mx-auto h-10 w-10 text-green-400" aria-hidden="true" />
                  <p className="mt-3 font-semibold text-foreground">{status.message}</p>
                  <button
                    type="button"
                    onClick={() => setStatus({ type: null, message: '' })}
                    className="mt-5 rounded-xl border border-border px-4 py-2 text-sm font-semibold text-foreground transition hover:border-primary hover:text-primary"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field id="name" label="Full name" required error={errors.name}>
                      <input type="text" autoComplete="name" placeholder="Your name" {...fieldProps('name')} />
                    </Field>
                    <Field id="email" label="Email address" required error={errors.email}>
                      <input type="email" autoComplete="email" placeholder="you@example.com" {...fieldProps('email')} />
                    </Field>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field id="phone" label="Phone number" error={errors.phone}>
                      <input type="tel" autoComplete="tel" placeholder="+91 99999 99999" {...fieldProps('phone')} />
                    </Field>
                    <Field id="subject" label="Subject" required error={errors.subject}>
                      <select {...fieldProps('subject')}>
                        <option value="">Select a subject</option>
                        {SUBJECTS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <Field id="message" label="Message" required error={errors.message} hint={`${formData.message.length}/${MESSAGE_MAX}`}>
                    <textarea rows={6} maxLength={MESSAGE_MAX} placeholder="How can we help?" {...fieldProps('message')} className={`${inputClass(Boolean(errors.message))} resize-y`} />
                  </Field>

                  {status.type === 'error' ? (
                    <div className="flex items-start gap-3 rounded-2xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-400" role="alert">
                      <XCircle className="mt-0.5 h-5 w-5 flex-shrink-0" aria-hidden="true" />
                      <span>{status.message}</span>
                    </div>
                  ) : null}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="group inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Send className="h-5 w-5 transition group-hover:translate-x-1" aria-hidden="true" />
                        Send message
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </section>

          <aside className="min-w-0 space-y-6 lg:col-span-2" aria-label="Other ways to reach us">
            <div className="rounded-2xl border border-border bg-card p-5 sm:p-8 shadow-card min-w-0">
              <h2 className="text-lg font-medium text-foreground">Prefer to write directly?</h2>
              <ul className="mt-5 space-y-3">
                {contactInfo.map((item) => (
                  <li key={item.label} className="flex items-center gap-3.5 rounded-2xl border border-border bg-surface-elevated p-3.5 sm:p-4 transition hover:border-primary/30 min-w-0">
                    <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary-text">
                      <item.icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted">{item.label}</p>
                      {item.href ? (
                        <a
                          href={item.href}
                          target={item.href.startsWith('http') ? '_blank' : undefined}
                          rel={item.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                          className="block break-all text-sm sm:text-base text-foreground transition hover:text-primary-text"
                        >
                          {item.value}
                        </a>
                      ) : (
                        <p className="text-foreground break-words">{item.value}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {WHATSAPP_NUMBER ? (
              <div className="rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8">
                <h2 className="text-lg font-medium text-foreground">Chat on WhatsApp</h2>
                <p className="mt-2 text-sm text-muted">For quick questions during business hours.</p>
                <a
                  href={`https://wa.me/${WHATSAPP_NUMBER}?text=Hello, I want to contact you.`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2.5 mt-5 rounded-lg bg-[#25D366] px-6 py-3.5 text-sm font-medium text-white transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]/70 focus-visible:ring-offset-2"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Chat on WhatsApp
                </a>
              </div>
            ) : null}

            <div className="flex items-start gap-4 rounded-2xl border border-border bg-card p-5 sm:p-7 shadow-card min-w-0">
              <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary-text">
                <Clock className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-lg font-semibold text-foreground">Reply time</h3>
                <p className="mt-1 text-sm text-muted">
                  We usually reply within 24 hours, Monday to Saturday, 9 AM to 6 PM IST.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}