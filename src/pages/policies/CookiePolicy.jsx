import { useSeo, injectJsonLd } from '../../lib/seo.js'
import PolicyTemplate from './PolicyTemplate.jsx'

export default function CookiePolicy() {
  useSeo({
    title: 'Cookie Policy | Resume PRO',
    description: 'Cookie policy for Resume PRO.',
    canonicalUrl: window.location?.href,
  })

  injectJsonLd('cookie-jsonld', {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Cookie Policy | Resume PRO',
  })

  return (
    <PolicyTemplate title="Cookie Policy" effective="2026-01-01">
      <p>
        Resume PRO uses browser storage and cookies only where they support authentication,
        preferences, drafts, and application functionality. This page describes the storage used
        by the application as currently implemented; it is not a promise of unrelated third-party behavior.
      </p>
      <h3>Session storage</h3>
      <p>
        The backend may set an HTTP-only refresh-token cookie for authenticated sessions. The cookie
        name and lifetime are managed by the backend, and cross-site or secure-cookie settings are
        enabled according to the deployed environment. Access-session data may also be retained in
        browser storage for the signed-in experience.
      </p>
      <h3>Local preferences and drafts</h3>
      <p>
        Resume PRO may store interface preferences, authentication state, temporary drafts, and
        in-progress workspace data in local storage or session storage. These values help preserve
        the experience and may be removed by signing out or clearing browser storage. Do not use a
        shared device for sensitive resume information unless you clear the browser data.
      </p>
      <h3>Third-party features</h3>
      <p>
        Google Sign-In may load Google’s scripts and use Google account information when Google OAuth
        is configured. Razorpay checkout may process payment data when payment checkout is enabled.
        Those providers apply their own cookie and privacy practices. Optional email, AI, storage, and
        analytics integrations may introduce additional provider behavior only when they are configured.
      </p>
      <h3>Choosing storage and cookie behavior</h3>
      <p>
        Browser settings can block or remove cookies and local storage, but doing so may prevent sign-in,
        refresh, saved preferences, or workspace features from working correctly. For questions about
        the app’s storage behavior, use the <a href="/contact">contact page</a>.
      </p>
    </PolicyTemplate>
  )
}

