import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const frontendRoot = path.resolve(__dirname, '..')

test('Auth and OtpVerify components render cleanly with accessible controls and preserved state', async () => {
  const vite = await createServer({
    root: frontendRoot,
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    logLevel: 'silent',
  })

  try {
    const { default: Auth } = await vite.ssrLoadModule('/src/pages/Auth.jsx')
    const { default: OtpVerify } = await vite.ssrLoadModule('/src/pages/OtpVerify.jsx')

    const authHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        {
          initialEntries: [
            {
              pathname: '/auth',
              state: { email: 'alex@example.com', error: 'Please sign in again' },
            },
          ],
        },
        React.createElement(Auth, { onAuthed: () => {} }),
      ),
    )

    assert.match(authHtml, /<h1[^>]*>Sign in to Resume PRO<\/h1>/)
    assert.match(authHtml, /href="\/"/)
    assert.match(authHtml, /aria-label="Switch to (light|dark) mode"/)
    assert.match(authHtml, /role="tablist"/)
    assert.match(authHtml, /role="tab"[^>]*aria-selected="true"/)
    assert.match(authHtml, /Sign in with email code/)
    assert.match(authHtml, /Please sign in again/)
    assert.match(authHtml, /value="alex@example\.com"/)
    assert.match(authHtml, /<form[^>]*novalidate=""/i)
    assert.match(authHtml, /inputmode="email"/i)
    assert.match(authHtml, /aria-label="Show password"[^>]*aria-pressed="false"/)
    assert.match(authHtml, /Remember session/)
    assert.match(authHtml, /Forgot password\?/)
    assert.match(authHtml, /Create your account/)

    // Verify every <label for="..."> matches an existing input id
    const labelTargets = [...authHtml.matchAll(/<label[^>]*for="([^"]+)"/g)].map((m) => m[1])
    assert.ok(labelTargets.length >= 2, 'Expected Email and Password labels to link via htmlFor')
    for (const id of labelTargets) {
      assert.ok(authHtml.includes(`id="${id}"`), `Missing input id="${id}" for label`)
    }

    const otpHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/verify?email=alex%40example.com'] },
        React.createElement(OtpVerify),
      ),
    )
    assert.match(otpHtml, /Verify your email/)
    assert.match(otpHtml, /alex@example\.com/)
    assert.match(otpHtml, /OTP digit 1/)
    assert.match(otpHtml, /OTP digit 6/)
  } finally {
    await vite.close()
  }
})

test('Auth page preserves all existing auth endpoints, mobile-first grid, and Google OAuth responsiveness', () => {
  const authSource = fs.readFileSync(path.join(frontendRoot, 'src/pages/Auth.jsx'), 'utf8')
  const appSource = fs.readFileSync(path.join(frontendRoot, 'src/App.jsx'), 'utf8')
  const otpSource = fs.readFileSync(path.join(frontendRoot, 'src/pages/OtpVerify.jsx'), 'utf8')

  // All existing auth API calls remain intact
  for (const apiFn of [
    'apiAuthConfig',
    'apiLogin',
    'apiRegister',
    'apiGoogleAuth',
    'apiEmailLoginRequest',
    'apiEmailLoginVerify',
    'apiForgotPassword',
    'apiResetPassword',
    'apiVerifyEmail',
  ]) {
    assert.ok(authSource.includes(apiFn), `Expected ${apiFn} to remain wired in Auth.jsx`)
  }

  // Root-cause mobile layout regressions stay fixed
  assert.ok(authSource.includes('grid-cols-1 lg:grid-cols-12'), 'Grid must define single column below lg')
  assert.ok(!authSource.includes('col-span-12 lg:col-span-6'), 'Unbounded col-span-12 must not remain on mobile grid child')
  assert.ok(authSource.includes('min-h-[100dvh]'), 'Dynamic viewport height prevents mobile keyboard clipping')
  assert.ok(authSource.includes('text-base sm:text-sm'), 'Mobile inputs must stay >=16px to prevent iOS auto-zoom')
  assert.ok(authSource.includes('inputMode="numeric"'), 'OTP field must request numeric mobile keypad')
  assert.ok(authSource.includes('autoComplete="one-time-code"'), 'OTP field must support one-time-code autofill')
  assert.ok(authSource.includes('ResizeObserver') && authSource.includes('Math.min(400, Math.max(200'), 'Google button width must adapt responsively without overflowing')
  assert.ok(
    appSource.includes("isAuthRoute ? 'w-full flex flex-col py-0' : 'layout-container pt-24 pb-10'"),
    'Auth route should not inherit duplicate .layout-container padding',
  )
  assert.ok(
    otpSource.includes('max-w-[46px]') && otpSource.includes('min-w-[36px]'),
    'OTP boxes must scale down gracefully on 320px viewports',
  )
})
