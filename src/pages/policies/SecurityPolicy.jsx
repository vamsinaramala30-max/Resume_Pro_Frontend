import { useSeo, injectJsonLd } from '../../lib/seo.js'
import PolicyTemplate from './PolicyTemplate.jsx'

export default function SecurityPolicy() {
  useSeo({
    title: 'Security Policy | Resume PRO',
    description: 'Security policy and disclosure information for Resume PRO.',
    canonicalUrl: window.location?.href,
  })

  injectJsonLd('security-jsonld', {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Security Policy | Resume PRO',
  })

  return (
    <PolicyTemplate title="Security Policy" effective="2026-01-01">
      <p>
        Resume PRO is designed to keep account actions authenticated and to restrict access to resume,
        career, payment, and document data. This page summarizes the controls implemented in the application;
        it is not a security guarantee or a promise of uninterrupted availability.
      </p>
      <h3>Authentication and access control</h3>
      <ul>
        <li>Protected API routes require a valid authenticated session.</li>
        <li>Account and resource actions include server-side ownership checks where applicable.</li>
        <li>Administrative and Premium capabilities use separate server-side authorization checks.</li>
        <li>Password operations, verification flows, refresh sessions, and logout are intended to invalidate or limit credential reuse.</li>
      </ul>
      <h3>Application safeguards</h3>
      <ul>
        <li>The backend applies request validation, rate-limit controls, security headers, CORS restrictions, and structured API errors.</li>
        <li>Uploaded career and resume files are validated and served through protected routes with filename and content-disposition handling.</li>
        <li>Razorpay requests use payment signatures and webhook verification when payment integration is configured.</li>
        <li>Public resume views expose only fields intended for public sharing.</li>
      </ul>
      <h3>Responsible disclosure</h3>
      <p>
        If you believe you found a security issue, submit the affected URL or API route, a minimal
        reproduction, and the impact through the <a href="/contact">contact page</a>. Do not access other
        users’ data, modify production records, upload harmful files, perform real payments, or publicly
        disclose sensitive details while a report is under review.
      </p>
      <h3>Provider and configuration responsibility</h3>
      <p>
        Supabase, hosting, email, AI, Google OAuth, and Razorpay settings must be configured privately.
        Service credentials must remain in backend or hosting environment variables. Optional paid services
        should stay disabled until they are explicitly configured and approved.
      </p>
    </PolicyTemplate>
  )
}

