import { useSeo, injectJsonLd } from '../lib/seo.js'

export default function Documentation() {
  useSeo({
    title: 'Documentation | Resume PRO',
    description: 'Developer and product documentation for Resume PRO.',
    canonicalUrl: window.location?.href,
  })

  injectJsonLd('docs-jsonld', {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Documentation | Resume PRO',
  })

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-20">
      <div className="mx-auto max-w-4xl">
        <div className="font-mono text-xs text-primary-text mb-2">Guide</div>
        <h1 className="font-display text-3xl sm:text-4xl font-normal text-foreground">Documentation</h1>
        <p className="mt-2 text-muted text-sm sm:text-base">Learn how to get the most out of Resume PRO tools.</p>

        <section className="mt-8 rounded-2xl border border-border bg-card shadow-card p-6">
          <div className="space-y-3">
            <h2 className="text-lg font-medium text-foreground">Getting started</h2>
            <ul className="list-disc pl-6 space-y-2 text-muted">
              <li>Use the Builder to create an ATS-friendly resume.</li>
              <li>Preview and export to PDF.</li>
              <li>Use the AI assistant for ATS optimization and rewriting.</li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  )
}
