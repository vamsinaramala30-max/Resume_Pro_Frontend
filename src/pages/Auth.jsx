import { useEffect, useMemo, useState, useCallback, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Mail, Lock, User, ArrowRight,
  CheckCircle, XCircle, Sparkles, Eye, EyeOff,
  Send, ArrowLeft, ShieldCheck, Check, Info,
} from 'lucide-react'

import LoadingButton from '../components/LoadingButton.jsx'
import {
  apiAuthConfig,
  apiLogin,
  apiRegister,
  apiGoogleAuth,
  apiEmailLoginRequest,
  apiEmailLoginVerify,
  apiForgotPassword,
  apiResetPassword,
  apiVerifyEmail,
} from '../lib/api.js'
import { isValidEmail } from '../lib/validators.js'
import { setAuthSession } from '../lib/authStore.js'

function GoogleIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.7 0 4.97-1 6.64-2.71l-3.57-2.77c-1.02.68-2.34 1.08-3.07 1.08-2.38 0-4.4-1.61-5.12-3.78H1.64v2.85C3.44 20.92 7.41 23 12 23z" fill="#34A853" />
      <path d="M6.88 14.09c-.21-.63-.33-1.31-.33-2.09s.12-1.46.33-2.09V7.07H1.64C1.08 8.55.81 10.22.81 12s.27 3.45.83 4.93l2.85-2.22z" fill="#FBBC05" />
      <path d="M12 4.58c1.32 0 2.52.45 3.45 1.35l2.77-2.77C16.97 1.78 14.7.75 12 0.75 7.41 2.56 3.44 5.64 1.64 10.11l2.85-2.22c.72 2.17 2.74 3.78 5.12 3.78z" fill="#EA4335" />
    </svg>
  )
}

function strengthScore(pw) {
  const s = String(pw || '')
  let score = 0
  if (s.length >= 8) score += 25
  if (s.length >= 12) score += 15
  if (/[A-Z]/.test(s)) score += 15
  if (/[a-z]/.test(s)) score += 15
  if (/[0-9]/.test(s)) score += 15
  if (/[^A-Za-z0-9]/.test(s)) score += 20
  return Math.min(100, score)
}

function getStrengthLabel(score) {
  if (score === 0) return ''
  if (score >= 80) return 'Strong'
  if (score >= 50) return 'Moderate'
  return 'Weak'
}

function barColor(score) {
  if (score >= 80) return 'bg-emerald-500'
  if (score >= 50) return 'bg-amber-500'
  return 'bg-rose-500'
}

function AuthTab({ active, onClick, children, icon: Icon }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold tracking-wide transition-all duration-200 ${
        active
          ? 'bg-primary text-primary-foreground shadow-md'
          : 'text-muted hover:text-foreground hover:bg-surface-hover'
      }`}
    >
      {Icon && <Icon className="h-3.5 w-3.5" />}
      {children}
    </button>
  )
}

function AuthMessage({ type, title, message, onClose }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className={`flex items-start gap-3 rounded-xl border p-3.5 text-xs ${
        type === 'success'
          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
          : type === 'error'
          ? 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300'
          : 'border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300'
      }`}
    >
      {type === 'success' ? (
        <CheckCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
      ) : type === 'error' ? (
        <XCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
      ) : (
        <Sparkles className="h-4 w-4 flex-shrink-0 mt-0.5" />
      )}
      <div className="flex-1 min-w-0">
        <div className="font-semibold">{title}</div>
        <div className="opacity-90 mt-0.5 leading-relaxed">{message}</div>
      </div>
      {onClose && (
        <button type="button" onClick={onClose} className="opacity-70 hover:opacity-100 flex-shrink-0 transition" aria-label="Dismiss">
          <XCircle className="h-3.5 w-3.5" />
        </button>
      )}
    </motion.div>
  )
}

function AuthInput({
  label,
  value,
  onChange,
  onBlur,
  type = 'text',
  placeholder = '',
  error,
  name,
  autoComplete,
  icon: Icon,
  disabled,
  maxLength,
  showPasswordToggle,
  onTogglePassword,
  showPasswordState,
}) {
  return (
    <div className="space-y-1.5 w-full">
      <div className="flex justify-between items-center px-0.5">
        <label className="text-[11px] font-semibold text-muted uppercase tracking-wider">{label}</label>
      </div>
      <div className="relative group">
        {Icon && (
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted group-focus-within:text-primary transition duration-200">
            <Icon className="h-4 w-4" />
          </div>
        )}
        <input
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          maxLength={maxLength}
          className={`w-full rounded-xl bg-background border py-3 px-4 text-sm text-foreground placeholder:text-muted/65 outline-none transition duration-200 ${
            Icon ? 'pl-10' : 'pl-4'
          } ${showPasswordToggle ? 'pr-10' : 'pr-4'} ${
            error
              ? 'border-rose-500/50 focus:border-rose-500 focus:ring-1 focus:ring-rose-500/20'
              : 'border-border focus:border-primary focus:ring-1 focus:ring-primary/20'
          } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
        />
        {showPasswordToggle && (
          <button
            type="button"
            onClick={onTogglePassword}
            disabled={disabled}
            aria-label={showPasswordState ? 'Hide password' : 'Show password'}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground transition duration-200"
          >
            {showPasswordState ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
      {error && (
        <motion.p
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-rose-500 text-xs px-0.5 flex items-center gap-1 font-medium"
        >
          <Info className="h-3.5 w-3.5 flex-shrink-0" />
          {error}
        </motion.p>
      )}
    </div>
  )
}

export default function Auth({ onAuthed }) {
  const location = useLocation()
  const [mode, setMode] = useState('login') // 'login' | 'register' | 'email-otp' | 'forgot' | 'reset-password'
  const [loading, setLoading] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)

  const [email, setEmail] = useState(() => location.state?.email || '')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [name, setName] = useState('')
  const [otp, setOtp] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [termsAccepted, setTermsAccepted] = useState(false)

  const [message, setMessage] = useState(() =>
    location.state?.error
      ? { type: 'error', title: 'Session Notice', message: location.state.error }
      : null
  )
  const [otpCountdown, setOtpCountdown] = useState(0)
  const [errors, setErrors] = useState({})
  const [resetSuccess, setResetSuccess] = useState(false)

  // Google OAuth configuration (env + backend config check)
  const [googleClientId, setGoogleClientId] = useState(() => import.meta.env.VITE_GOOGLE_CLIENT_ID || null)
  const [googleEnabled, setGoogleEnabled] = useState(() => Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID))
  const googleButtonRef = useRef(null)

  const score = useMemo(() => strengthScore(password), [password])

  useEffect(() => {
    let active = true
    apiAuthConfig()
      .then((cfg) => {
        if (!active) return
        if (cfg?.googleEnabled && cfg?.googleClientId) {
          setGoogleEnabled(true)
          setGoogleClientId((prev) => prev || cfg.googleClientId)
        } else if (cfg && cfg.googleEnabled === false) {
          setGoogleEnabled(false)
        }
      })
      .catch(() => {
        // Keep env-based state if backend config check fails
      })
    return () => { active = false }
  }, [])

  const completeAuth = useCallback(
    (data) => {
      const auth = { token: data.token, user: data.user, rememberMe, createdAt: Date.now() }
      setAuthSession(auth)
      onAuthed(auth)
    },
    [onAuthed, rememberMe]
  )

  // Initialize Google Identity Services when configured
  useEffect(() => {
    if (!googleEnabled || !googleClientId || !['login', 'register'].includes(mode)) return
    let cancelled = false

    const handleCredentialResponse = async (response) => {
      if (!response?.credential) return
      setLoading(true)
      setMessage(null)
      try {
        const data = await apiGoogleAuth({ credential: response.credential, rememberMe })
        if (!cancelled) completeAuth(data)
      } catch (e) {
        if (!cancelled) {
          setMessage({ type: 'error', title: 'Google Sign-In Failed', message: e?.message || 'Unable to sign in with Google.' })
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    const renderGoogleButton = () => {
      if (cancelled || !window.google?.accounts?.id || !googleButtonRef.current) return
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: handleCredentialResponse,
      })
      googleButtonRef.current.innerHTML = ''
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        theme: 'outline',
        size: 'large',
        width: googleButtonRef.current.offsetWidth || 360,
        text: mode === 'register' ? 'signup_with' : 'signin_with',
        shape: 'pill',
      })
    }

    if (window.google?.accounts?.id) {
      renderGoogleButton()
      return () => { cancelled = true }
    }

    const existingScript = document.querySelector('script[data-gsi-client="true"]')
    if (existingScript) {
      existingScript.addEventListener('load', renderGoogleButton)
      return () => {
        cancelled = true
        existingScript.removeEventListener('load', renderGoogleButton)
      }
    }

    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.dataset.gsiClient = 'true'
    script.onload = renderGoogleButton
    document.head.appendChild(script)

    return () => { cancelled = true }
  }, [googleEnabled, googleClientId, mode, rememberMe, completeAuth])

  useEffect(() => {
    if (otpCountdown <= 0) return
    const timer = setInterval(() => setOtpCountdown((prev) => Math.max(0, prev - 1)), 1000)
    return () => clearInterval(timer)
  }, [otpCountdown])

  const showMsg = useCallback((type, title, msg) => {
    setMessage({ type, title, message: msg })
  }, [])

  const validateField = (field, val) => {
    const errs = { ...errors }
    if (field === 'email') {
      if (!val.trim()) errs.email = 'Email address is required'
      else if (!isValidEmail(val)) errs.email = 'Please enter a valid email address'
      else delete errs.email
    }
    if (field === 'password') {
      if (!val.trim()) errs.password = 'Password is required'
      else if (val.length < 6) errs.password = 'Password must be at least 6 characters long'
      else delete errs.password
    }
    if (field === 'confirmPassword') {
      if (!val.trim()) errs.confirmPassword = 'Please confirm your password'
      else if (val !== password) errs.confirmPassword = 'Passwords do not match'
      else delete errs.confirmPassword
    }
    if (field === 'name') {
      if (!val.trim()) errs.name = 'Full name is required'
      else delete errs.name
    }
    setErrors(errs)
  }

  const validateAll = () => {
    const errs = {}
    if (!email.trim()) errs.email = 'Email address is required'
    else if (!isValidEmail(email)) errs.email = 'Please enter a valid email address'

    if (['login', 'register', 'reset-password'].includes(mode)) {
      if (!password.trim()) errs.password = 'Password is required'
      else if (password.length < 6) errs.password = 'Password must be at least 6 characters'
    }

    if (mode === 'register') {
      if (!name.trim()) errs.name = 'Full name is required'
      if (password !== confirmPassword) errs.confirmPassword = 'Passwords do not match'
      if (!termsAccepted) errs.terms = 'You must accept the terms and conditions'
    }

    if (mode === 'reset-password') {
      if (password !== confirmPassword) errs.confirmPassword = 'Passwords do not match'
    }

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  async function handlePasswordLogin() {
    if (!validateAll()) return
    setLoading(true)
    setMessage(null)
    try {
      const data = await apiLogin({ email, password, rememberMe })
      completeAuth(data)
    } catch (e) {
      showMsg('error', 'Login Failed', e?.message || 'Please check your credentials and try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleRegister() {
    if (!validateAll()) return
    setLoading(true)
    setMessage(null)
    try {
      const data = await apiRegister({ name, email, password, rememberMe })
      if (data.needsVerification) {
        showMsg('success', 'Account Created', 'Enter the 6-digit verification code sent to your email.')
        setMode('email-otp')
        setOtpSent(true)
        setOtpCountdown(60)
        return
      }
      completeAuth(data)
    } catch (e) {
      showMsg('error', 'Registration Failed', e?.message || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleEmailLoginRequest() {
    if (!email.trim() || !isValidEmail(email)) {
      setErrors({ email: 'Please provide a valid email address first.' })
      return
    }
    setLoading(true)
    setMessage(null)
    try {
      await apiEmailLoginRequest({ email })
      setOtpSent(true)
      setMode('email-otp')
      setOtpCountdown(60)
      showMsg('success', 'Code Sent', `Check ${email} for your 6-digit sign-in code.`)
    } catch (e) {
      showMsg('error', 'Delivery Failed', e?.message || 'Could not send verification code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleEmailLoginVerify() {
    if (!email.trim() || !isValidEmail(email)) {
      setErrors({ email: 'Please enter a valid email address.' })
      return
    }
    if (!otpSent) {
      await handleEmailLoginRequest()
      return
    }
    if (!otp.trim() || otp.length !== 6) {
      showMsg('error', 'Invalid Code', 'Please enter the 6-digit code sent to your email.')
      return
    }
    setLoading(true)
    setMessage(null)
    try {
      const data = await apiEmailLoginVerify({ email, otp, rememberMe })
      completeAuth(data)
    } catch (loginErr) {
      if (loginErr?.message?.toLowerCase().includes('not verified')) {
        try {
          await apiVerifyEmail({ email, otp })
          showMsg('success', 'Email Verified', 'Your email is verified. Please sign in.')
          changeMode('login')
          return
        } catch (verifyErr) {
          showMsg('error', 'Verification Failed', verifyErr?.message || 'Invalid or expired code.')
          return
        }
      }
      showMsg('error', 'Verification Failed', loginErr?.message || 'Invalid or expired code.')
    } finally {
      setLoading(false)
    }
  }

  async function handleForgotPassword() {
    if (!email.trim() || !isValidEmail(email)) {
      setErrors({ email: 'Please enter your registered email address.' })
      return
    }
    setLoading(true)
    setMessage(null)
    try {
      await apiForgotPassword({ email })
      setMode('reset-password')
      setOtp('')
      setPassword('')
      setConfirmPassword('')
      setOtpCountdown(60)
      showMsg('success', 'Reset Code Sent', `Enter the 6-digit code sent to ${email} and choose a new password.`)
    } catch (e) {
      showMsg('error', 'Request Failed', e?.message || 'Unable to send reset code.')
    } finally {
      setLoading(false)
    }
  }

  async function handlePasswordReset() {
    if (!validateAll()) return
    if (!otp.trim() || otp.length !== 6) {
      showMsg('error', 'Invalid Code', 'Please enter your 6-digit reset code.')
      return
    }
    setLoading(true)
    setMessage(null)
    try {
      await apiResetPassword({ email, otp, newPassword: password })
      setResetSuccess(true)
      setPassword('')
      setConfirmPassword('')
      setOtp('')
    } catch (e) {
      showMsg('error', 'Reset Failed', e?.message || 'Invalid or expired reset code.')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (e) => {
    e?.preventDefault()
    switch (mode) {
      case 'login': return handlePasswordLogin()
      case 'register': return handleRegister()
      case 'email-otp': return handleEmailLoginVerify()
      case 'forgot': return handleForgotPassword()
      case 'reset-password': return handlePasswordReset()
      default: return handlePasswordLogin()
    }
  }

  const changeMode = (targetMode) => {
    setMode(targetMode)
    setMessage(null)
    setErrors({})
    setResetSuccess(false)
    if (targetMode !== 'email-otp') setOtpSent(false)
  }

  return (
    <div className="min-h-screen bg-background text-foreground relative flex items-center justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="absolute -top-40 -left-40 h-[500px] w-[500px] rounded-full bg-primary/10 blur-[120px]" />
        <div className="absolute top-1/3 -right-40 h-[600px] w-[600px] rounded-full bg-surface-elevated/60 blur-[150px]" />
      </div>

      <div className="relative z-10 w-full max-w-5xl mx-auto">
        <div className="grid gap-12 lg:grid-cols-12 items-center">
          {/* Left Column */}
          <div className="hidden lg:flex lg:col-span-6 flex-col justify-center space-y-8 pr-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-elevated px-4 py-1.5 text-xs font-semibold text-primary tracking-wider w-fit">
              <Sparkles className="h-3.5 w-3.5" />
              AI RESUME & CAREER WORKSPACE
            </div>

            <div className="space-y-4">
              <h1 className="text-4xl xl:text-5xl font-extrabold tracking-tight leading-[1.15] text-foreground">
                Create a resume that gets you{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-amber-400 to-primary-hover">
                  hired.
                </span>
              </h1>
              <p className="text-muted text-sm leading-relaxed max-w-md">
                Build ATS-ready resumes with structured section editors, live A4 preview, cloud autosave, and intelligent AI rewriting.
              </p>
            </div>

            <div className="relative rounded-2xl border border-border bg-card p-5 shadow-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-border pb-3.5 mb-4">
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-rose-500/60" />
                  <div className="h-3 w-3 rounded-full bg-amber-500/60" />
                  <div className="h-3 w-3 rounded-full bg-emerald-500/60" />
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-semibold text-muted bg-surface-elevated px-2.5 py-1 rounded border border-border">
                  <ShieldCheck className="h-3 w-3 text-primary" />
                  ATS Readiness
                </div>
              </div>
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="h-3 w-32 rounded bg-surface-elevated" />
                    <div className="h-2 w-20 rounded bg-surface-elevated/70" />
                  </div>
                  <div className="text-xs font-bold text-emerald-500">92% Optimal</div>
                </div>
                <div className="h-2 w-full rounded bg-surface-elevated overflow-hidden">
                  <div className="h-full w-[92%] bg-gradient-to-r from-amber-500 to-emerald-500" />
                </div>
                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <div className="p-2.5 rounded-lg bg-surface-elevated border border-border flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-emerald-500 flex-shrink-0" />
                    <span className="text-[11px] font-medium text-foreground">ATS Structure</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-surface-elevated border border-border flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-emerald-500 flex-shrink-0" />
                    <span className="text-[11px] font-medium text-foreground">AI Impact Metrics</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column */}
          <div className="col-span-12 lg:col-span-6 flex flex-col w-full max-w-md mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="relative rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-card"
            >
              <div className="mb-6">
                <h2 className="text-xl font-bold tracking-tight text-foreground mb-1.5">
                  {mode === 'login' && 'Sign in to Resume PRO'}
                  {mode === 'register' && 'Create your free account'}
                  {mode === 'email-otp' && 'Sign in with Email Code'}
                  {mode === 'forgot' && 'Reset Password'}
                  {mode === 'reset-password' && 'Set New Password'}
                </h2>
                <p className="text-xs text-muted leading-relaxed">
                  {mode === 'login' && 'Access your saved resumes, templates, and AI assistant.'}
                  {mode === 'register' && 'Start building ATS-ready resumes with cloud sync.'}
                  {mode === 'email-otp' && 'Enter your email to receive a one-time 6-digit login code.'}
                  {mode === 'forgot' && 'Enter your registered email address to receive a 6-digit reset code.'}
                  {mode === 'reset-password' && `Enter the 6-digit code sent to ${email} and choose a new password.`}
                </p>
              </div>

              {(mode === 'login' || mode === 'register') && (
                <div className="flex gap-1 rounded-xl bg-surface-elevated p-1 mb-5 border border-border">
                  <AuthTab active={mode === 'login'} onClick={() => changeMode('login')} icon={Lock}>Login</AuthTab>
                  <AuthTab active={mode === 'register'} onClick={() => changeMode('register')} icon={User}>Register</AuthTab>
                </div>
              )}

              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => {
                    changeMode('email-otp')
                    if (email && isValidEmail(email)) setOtpSent(false)
                  }}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-border bg-surface-elevated py-2.5 text-xs font-bold text-foreground hover:bg-surface-hover transition duration-200 mb-5"
                >
                  <Mail className="h-3.5 w-3.5 text-primary" />
                  Sign in with email code
                </button>
              )}

              <AnimatePresence mode="wait">
                {message && (
                  <div className="mb-5">
                    <AuthMessage
                      type={message.type}
                      title={message.title}
                      message={message.message}
                      onClose={() => setMessage(null)}
                    />
                  </div>
                )}
              </AnimatePresence>

              {resetSuccess ? (
                <div className="text-center space-y-5 py-2">
                  <div className="inline-flex items-center justify-center h-14 w-14 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                    <Check className="h-6 w-6" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-lg font-bold text-foreground">Password Updated</h3>
                    <p className="text-xs text-muted leading-relaxed">
                      Your password has been reset. You can now sign in with your new credentials.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => changeMode('login')}
                    className="w-full bg-primary text-primary-foreground font-bold py-3 rounded-xl text-xs hover:brightness-110 transition"
                  >
                    Sign In Now
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {mode === 'register' && (
                    <AuthInput
                      label="Full Name"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value)
                        if (errors.name) validateField('name', e.target.value)
                      }}
                      onBlur={() => validateField('name', name)}
                      placeholder="e.g. Aarav Sharma"
                      autoComplete="name"
                      icon={User}
                      error={errors.name}
                      disabled={loading}
                    />
                  )}

                  <AuthInput
                    label="Email Address"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      const nextEmail = e.target.value
                      setEmail(nextEmail)
                      if (mode === 'email-otp' && otpSent) {
                        setOtpSent(false)
                        setOtp('')
                      }
                      if (errors.email) validateField('email', nextEmail)
                    }}
                    onBlur={() => validateField('email', email)}
                    placeholder="name@example.com"
                    autoComplete="email"
                    icon={Mail}
                    error={errors.email}
                    disabled={loading || mode === 'reset-password'}
                  />

                  {((mode === 'email-otp' && otpSent) || mode === 'reset-password') && (
                    <div className="space-y-2">
                      <AuthInput
                        label="6-Digit Security Code"
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        maxLength={6}
                        icon={Lock}
                        disabled={loading}
                      />
                      <div className="flex items-center justify-between text-xs px-0.5">
                        <button
                          type="button"
                          onClick={() => changeMode('login')}
                          className="flex items-center gap-1.5 text-muted hover:text-foreground transition font-medium"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" /> Back to Login
                        </button>
                        {otpCountdown > 0 ? (
                          <span className="text-muted">Resend in {otpCountdown}s</span>
                        ) : (
                          <button
                            type="button"
                            onClick={mode === 'reset-password' ? handleForgotPassword : handleEmailLoginRequest}
                            className="text-primary hover:underline font-bold"
                          >
                            Resend Code
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {['login', 'register', 'reset-password'].includes(mode) && (
                    <div className="space-y-4">
                      <AuthInput
                        label={mode === 'reset-password' ? 'New Password' : 'Password'}
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value)
                          if (errors.password) validateField('password', e.target.value)
                        }}
                        onBlur={() => validateField('password', password)}
                        placeholder="••••••••"
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        icon={Lock}
                        error={errors.password}
                        disabled={loading}
                        showPasswordToggle
                        onTogglePassword={() => setShowPassword((prev) => !prev)}
                        showPasswordState={showPassword}
                      />

                      {(mode === 'register' || mode === 'reset-password') && password.length > 0 && (
                        <div className="bg-surface-elevated border border-border rounded-xl p-3 space-y-2">
                          <div className="flex justify-between items-center text-[10px] font-bold text-muted uppercase tracking-wider">
                            <span>Password Strength</span>
                            <span className={score >= 80 ? 'text-emerald-500' : score >= 50 ? 'text-amber-500' : 'text-rose-500'}>
                              {getStrengthLabel(score)}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-background overflow-hidden">
                            <motion.div animate={{ width: `${score}%` }} className={`h-full ${barColor(score)}`} />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {['register', 'reset-password'].includes(mode) && (
                    <AuthInput
                      label="Confirm Password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value)
                        if (errors.confirmPassword) validateField('confirmPassword', e.target.value)
                      }}
                      onBlur={() => validateField('confirmPassword', confirmPassword)}
                      placeholder="••••••••"
                      autoComplete="new-password"
                      icon={Lock}
                      error={errors.confirmPassword}
                      disabled={loading}
                      showPasswordToggle
                      onTogglePassword={() => setShowConfirmPassword((prev) => !prev)}
                      showPasswordState={showConfirmPassword}
                    />
                  )}

                  {mode === 'register' && (
                    <div className="space-y-2 pt-1">
                      <label className="flex items-start gap-2.5 text-xs text-muted cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={termsAccepted}
                          onChange={(e) => {
                            setTermsAccepted(e.target.checked)
                            if (e.target.checked && errors.terms) {
                              const next = { ...errors }
                              delete next.terms
                              setErrors(next)
                            }
                          }}
                          disabled={loading}
                          className="mt-0.5 h-3.5 w-3.5 accent-primary rounded border-border"
                        />
                        <span>
                          I agree to the{' '}
                          <a href="/terms" target="_blank" rel="noreferrer" className="text-foreground hover:underline font-semibold">
                            Terms of Service
                          </a>{' '}
                          and{' '}
                          <a href="/privacy" target="_blank" rel="noreferrer" className="text-foreground hover:underline font-semibold">
                            Privacy Policy
                          </a>.
                        </span>
                      </label>
                      {errors.terms && (
                        <p className="text-rose-500 text-xs flex items-center gap-1 font-medium">
                          <Info className="h-3.5 w-3.5 flex-shrink-0" />
                          {errors.terms}
                        </p>
                      )}
                    </div>
                  )}

                  {mode === 'login' && (
                    <div className="flex items-center justify-between text-xs px-0.5 pt-1 pb-1">
                      <label className="flex items-center gap-2 text-muted cursor-pointer select-none font-medium">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          disabled={loading}
                          className="h-3.5 w-3.5 accent-primary rounded border-border"
                        />
                        Remember session
                      </label>
                      <button
                        type="button"
                        onClick={() => changeMode('forgot')}
                        disabled={loading}
                        className="text-muted hover:text-primary font-bold transition"
                      >
                        Forgot password?
                      </button>
                    </div>
                  )}

                  <div className="pt-2 space-y-4">
                    {['login', 'register'].includes(mode) && (
                      <>
                        <LoadingButton
                          type="submit"
                          loading={loading}
                          disabled={loading}
                          className="w-full bg-primary text-primary-foreground font-bold hover:brightness-110 transition py-3 rounded-xl flex items-center justify-center text-xs tracking-wider uppercase"
                        >
                          {mode === 'register' ? 'Create Account' : 'Sign In'}
                          <ArrowRight className="ml-2 h-4 w-4" />
                        </LoadingButton>

                        <div className="relative my-4">
                          <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t border-border" />
                          </div>
                          <div className="relative flex justify-center text-[10px] uppercase tracking-wider">
                            <span className="bg-card px-3 text-muted font-bold">Or continue with</span>
                          </div>
                        </div>

                        {googleEnabled && googleClientId ? (
                          <div className="flex justify-center">
                            <div ref={googleButtonRef} className="w-full flex justify-center" />
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            <button
                              type="button"
                              disabled
                              aria-disabled="true"
                              title="Google Sign-In requires VITE_GOOGLE_CLIENT_ID and GOOGLE_CLIENT_ID configuration"
                              className="w-full flex items-center justify-center gap-2 rounded-xl border border-border bg-surface-elevated py-2.5 text-xs font-bold text-muted opacity-55 cursor-not-allowed"
                            >
                              <GoogleIcon className="h-4 w-4" />
                              Continue with Google (Unavailable)
                            </button>
                            <p className="text-[10px] text-center text-muted">
                              Google OAuth is disabled until client credentials are configured.
                            </p>
                          </div>
                        )}
                      </>
                    )}

                    {mode === 'email-otp' && (
                      <div className="space-y-3">
                        <LoadingButton
                          type="submit"
                          loading={loading}
                          disabled={loading}
                          className="w-full bg-primary text-primary-foreground font-bold py-3 rounded-xl text-xs tracking-wider uppercase hover:brightness-110 transition"
                        >
                          {otpSent ? 'Verify & Sign In' : 'Send 6-Digit Code'}
                          <ArrowRight className="ml-2 h-4 w-4" />
                        </LoadingButton>
                        {!otpSent && (
                          <button
                            type="button"
                            onClick={() => changeMode('login')}
                            className="w-full text-center text-xs text-muted hover:text-foreground py-1 font-medium"
                          >
                            Back to Password Login
                          </button>
                        )}
                      </div>
                    )}

                    {mode === 'forgot' && (
                      <div className="space-y-3">
                        <LoadingButton
                          type="submit"
                          loading={loading}
                          disabled={loading}
                          className="w-full bg-primary text-primary-foreground font-bold py-3 rounded-xl text-xs tracking-wider uppercase hover:brightness-110 transition"
                        >
                          Send Reset Code
                          <Send className="ml-2 h-3.5 w-3.5" />
                        </LoadingButton>
                        <button
                          type="button"
                          onClick={() => changeMode('login')}
                          disabled={loading}
                          className="w-full text-center text-xs text-muted hover:text-foreground transition py-1 font-medium"
                        >
                          Return to Login
                        </button>
                      </div>
                    )}

                    {mode === 'reset-password' && (
                      <LoadingButton
                        type="submit"
                        loading={loading}
                        disabled={loading}
                        className="w-full bg-primary text-primary-foreground font-bold py-3 rounded-xl text-xs tracking-wider uppercase hover:brightness-110 transition"
                      >
                        Reset Password
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </LoadingButton>
                    )}
                  </div>
                </form>
              )}

              {!resetSuccess && (
                <div className="mt-6 text-center text-xs text-muted">
                  {mode === 'login' && (
                    <p>
                      New to Resume PRO?{' '}
                      <button
                        type="button"
                        onClick={() => changeMode('register')}
                        className="text-primary hover:underline font-bold ml-0.5"
                      >
                        Create your account
                      </button>
                    </p>
                  )}
                  {mode === 'register' && (
                    <p>
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => changeMode('login')}
                        className="text-primary hover:underline font-bold ml-0.5"
                      >
                        Sign in
                      </button>
                    </p>
                  )}
                </div>
              )}
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  )
}
