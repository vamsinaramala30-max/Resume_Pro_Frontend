import { useState } from 'react'
import { useSeo, injectJsonLd } from '../lib/seo.js'
import { AccordionItem } from '../components/ui/MotionPrimitives.jsx'

const FAQ_ITEMS = [
  { q: 'Is Resume PRO really ATS-friendly?', a: 'Yes. Templates are structured for clean parsing and scannability.' },
  { q: 'Do I need Premium to export?', a: 'Free accounts can preview and export PDF or print. Premium adds DOCX exports, premium templates, version history, and higher AI limits.' },
  { q: 'How much does Premium cost, and does it renew automatically?', a: 'Free is ₹0. Premium Monthly is ₹49 for 30 days and Premium Yearly is ₹499 for 365 days. Both are one-time purchases and do not auto-renew.' },
  { q: 'What is Founder Premium?', a: 'Founder Premium is a private lifetime entitlement for the verified owner account. It is not available for purchase and does not grant administrator privileges.' },
  { q: 'Can I regenerate bullet points?', a: 'Yes. Use the AI assistant to rewrite or tailor content without inventing experience.' },
];

export default function FAQ() {
  const [openIdx, setOpenIdx] = useState(0)

  useSeo({
    title: 'FAQ | Resume PRO',
    description: 'Frequently asked questions about Resume PRO.',
    canonicalUrl: typeof window !== 'undefined' ? window.location?.href : '',
  })

  injectJsonLd('faq-jsonld', {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_ITEMS.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  })

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-20">
      <div className="mx-auto max-w-4xl">
        <div className="font-mono text-xs text-primary-text mb-2">Help</div>
        <h1 className="font-display text-3xl sm:text-4xl font-normal text-foreground">FAQ</h1>
        <p className="mt-2 text-muted text-sm sm:text-base">Answers to the most common questions.</p>

        <section className="mt-8 space-y-3">
          {FAQ_ITEMS.map((f, idx) => (
            <AccordionItem
              key={f.q}
              index={idx}
              question={f.q}
              answer={f.a}
              isOpen={openIdx === idx}
              onToggle={() => setOpenIdx((prev) => (prev === idx ? -1 : idx))}
            />
          ))}
        </section>
      </div>
    </div>
  )
}
