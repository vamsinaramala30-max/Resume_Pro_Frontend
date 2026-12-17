import { useEffect, useId, useMemo, useState, useCallback, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Mail,
  Lock,
  User,
  ArrowRight,
  CheckCircle,
  XCircle,
  Sparkles,
  Eye,
  EyeOff,
  Send,
  ArrowLeft,
  ShieldCheck,
  Check,
  Info,
  X,
  Sun,
  Moon,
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
  apiResendVerify,
} from '../lib/api.js'
import { isValidEmail } from '../lib/validators.js'
import { setAuthSession } from '../lib/authStore.js'
import { useTheme } from '../lib/themeStore.jsx'
import { useSeo } from '../lib/seo.js'
import { SpatialTiltSurface, RegistrationCorners } from '../components/ui/MotionPrimitives.jsx'
import { isMotionDomAvailable } from '../lib/motionConfig.js'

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

function AuthTab({ active, onClick, children, icon: Icon, disabled }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      disabled={disabled}
      onClick={onClick}
      className={`min-h-[44px] flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm sm:text-xs font-semibold tracking-wide whitespace-nowrap transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 disabled:cursor-not-allowed ${
        active
          ? 'bg-primary text-primary-foreground shadow-sm'
          : 'text-muted hover:text-foreground hover:bg-surface-hover/70'
      }`}
    >
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      <span>{children}</span>
    </button>
  )
}

function AuthMessage({ type, title, message, onClose }) {
  return (
    <motion.div
      role={type === 'error' ? 'alert' : 'status'}
      aria-live="polite"
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      className={`flex items-start gap-3 rounded-xl border p-3.5 text-xs ${
        type === 'success'
          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
          : type === 'error'
          ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          : 'border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300'
      }`}
    >
      {type === 'success' ? (
        <CheckCircle className="h-4 w-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
      ) : type === 'error' ? (
        <XCircle className="h-4 w-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
      ) : (
        <Sparkles className="h-4 w-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
      )}
      <div className="flex-1 min-w-0 break-words">
        <div className="font-semibold text-[13px] sm:text-xs">{title}</div>
        <div className="opacity-95 mt-0.5 leading-relaxed">{message}</div>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="-mr-1 -mt-1 inline-flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg opacity-75 hover:opacity-100 hover:bg-foreground/5 transition"
          aria-label="Dismiss message"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </motion.div>
  )
}

function AuthInput({
  id,
  label,
  value,
  onChange,
  onBlur,
  type = 'text',
  placeholder = '',
  error,
  name,
  autoComplete,
  inputMode,
  pattern,
  autoCapitalize,
  autoCorrect,
  spellCheck,
  enterKeyHint,
  icon: Icon,
  disabled,
  maxLength,
  showPasswordToggle,
  onTogglePassword,
  showPasswordState,
  inputClassName = '',
}) {
  const generatedId = useId()
  const inputId = id || generatedId
  const errorId = error ? `${inputId}-error` : undefined

  return (
    <div className="space-y-1.5 w-full min-w-0">
      <div className="flex justify-between items-center px-0.5">
        <label
          htmlFor={inputId}
          className="text-[11px] font-semibold text-muted uppercase tracking-wider cursor-pointer"
        >
          {label}
        </label>
      </div>
      <div className="relative group">
        {Icon && (
          <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted group-focus-within:text-primary-text transition duration-200">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </div>
        )}
        <input
          id={inputId}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          inputMode={inputMode}
          pattern={pattern}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          spellCheck={spellCheck}
          enterKeyHint={enterKeyHint}
          disabled={disabled}
          maxLength={maxLength}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={errorId}
          className={`w-full min-h-[46px] rounded-xl bg-surface border py-2.5 text-base sm:text-sm text-foreground placeholder:text-muted/65 outline-none transition duration-200 ${
            Icon ? 'pl-10' : 'pl-4'
          } ${showPasswordToggle ? 'pr-12' : 'pr-4'} ${
            error
              ? 'border-rose-500/70 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
              : 'border-input hover:border-muted/50 focus:border-primary focus:ring-2 focus:ring-primary/20'
          } ${disabled ? 'opacity-60 cursor-not-allowed' : ''} ${inputClassName}`}
        />
        {showPasswordToggle && (
          <button
            type="button"
            onClick={onTogglePassword}
            disabled={disabled}
            aria-label={showPasswordState ? 'Hide password' : 'Show password'}
            aria-pressed={Boolean(showPasswordState)}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-hover transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
          >
            {showPasswordState ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
      {error && (
        <motion.p
          id={errorId}
          role="alert"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-rose-600 dark:text-rose-400 text-xs px-0.5 flex items-start gap-1.5 font-medium leading-snug"
        >
          <Info className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </motion.p>
      )}
    </div>
  )
}

export default function Auth({ onAuthed }) {
  const location = useLocation()
  const { resolvedTheme, toggleTheme } = useTheme()

  useSeo({
    title: 'Sign In | Resume PRO',
    description: 'Sign in to Resume PRO to access your saved resumes, templates, and AI career assistant.',
  })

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
  const rememberMeRef = useRef(rememberMe)
  rememberMeRef.current = rememberMe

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
    (data, persistSession = rememberMeRef.current) => {
      const auth = { token: data.token, user: data.user, rememberMe: persistSession, createdAt: Date.now() }
      setAuthSession(auth)
      onAuthed(auth)
    },
    [onAuthed]
  )

  // Initialize Google Identity Services when configured, adapting cleanly to viewport width and theme
  useEffect(() => {
    if (!googleEnabled || !googleClientId || !['login', 'register'].includes(mode)) return
    let cancelled = false
    let lastRenderedWidth = 0

    const handleCredentialResponse = async (response) => {
      if (!response?.credential) return
      const currentRemember = rememberMeRef.current
      setLoading(true)
      setMessage(null)
      try {
        const data = await apiGoogleAuth({ credential: response.credential, rememberMe: currentRemember })
        if (!cancelled) completeAuth(data, currentRemember)
      } catch (e) {
        if (!cancelled) {
          setMessage({ type: 'error', title: 'Google Sign-In Failed', message: e?.message || 'Unable to sign in with Google.' })
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    const renderGoogleButton = (force = false) => {
      if (cancelled || !window.google?.accounts?.id || !googleButtonRef.current) return
      const containerWidth = googleButtonRef.current.parentElement?.clientWidth || googleButtonRef.current.offsetWidth || 320
      const targetWidth = Math.min(400, Math.max(200, Math.floor(containerWidth)))
      if (!force && lastRenderedWidth && Math.abs(targetWidth - lastRenderedWidth) < 12) return

      lastRenderedWidth = targetWidth
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: handleCredentialResponse,
      })
      googleButtonRef.current.innerHTML = ''
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        theme: resolvedTheme === 'dark' ? 'filled_black' : 'outline',
        size: 'large',
        width: targetWidth,
        text: mode === 'register' ? 'signup_with' : 'signin_with',
        shape: 'pill',
      })
    }

    let resizeObserver = null
    const setupObserver = () => {
      if (typeof ResizeObserver === 'undefined' || !googleButtonRef.current?.parentElement) return
      resizeObserver = new ResizeObserver(() => {
        if (window.google?.accounts?.id) renderGoogleButton(false)
      })
      resizeObserver.observe(googleButtonRef.current.parentElement)
    }

    if (window.google?.accounts?.id) {
      renderGoogleButton(true)
      setupObserver()
      return () => {
        cancelled = true
        resizeObserver?.disconnect()
      }
    }

    const onScriptLoad = () => {
      renderGoogleButton(true)
      setupObserver()
    }

    const existingScript = document.querySelector('script[data-gsi-client="true"]')
    if (existingScript) {
      existingScript.addEventListener('load', onScriptLoad)
      return () => {
        cancelled = true
        existingScript.removeEventListener('load', onScriptLoad)
        resizeObserver?.disconnect()
      }
    }

    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.dataset.gsiClient = 'true'
    script.onload = onScriptLoad
    document.head.appendChild(script)

    return () => {
      cancelled = true
      resizeObserver?.disconnect()
    }
  }, [googleEnabled, googleClientId, mode, resolvedTheme, completeAuth])

  useEffect(() => {
    if (otpCountdown <= 0) return
    const timer = setInterval(() => setOtpCountdown((prev) => Math.max(0, prev - 1)), 1000)
    return () => clearInterval(timer)
  }, [otpCountdown])

  const showMsg = useCallback((type, title, msg) => {
    setMessage({ type, title, message: msg })
  }, [])

  const validateField = (field, val, overridePassword) => {
    const activePassword = overridePassword !== undefined ? overridePassword : password
    setErrors((prev) => {
      const errs = { ...prev }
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
        else if (val !== activePassword) errs.confirmPassword = 'Passwords do not match'
        else delete errs.confirmPassword
      }
      if (field === 'name') {
        if (!val.trim()) errs.name = 'Full name is required'
        else delete errs.name
      }
      return errs
    })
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
      completeAuth(data, rememberMe)
    } catch (e) {
      if (e?.code === 'EMAIL_NOT_VERIFIED') {
        setMode('verify-email')
        setOtp('')
        setOtpSent(true)
        setOtpCountdown(0)
        showMsg('error', 'Email Verification Required', e?.message || 'Please verify your email address before signing in.')
        return
      }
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
        setMode('verify-email')
        setOtp('')
        setOtpSent(true)
        setOtpCountdown(data.verificationSent ? 60 : 0)
        if (data.emailDeliveryUnavailable || data.verificationSent === false) {
          showMsg(
            'error',
            'Email Delivery Unavailable',
            data.message || 'Account created, but verification email could not be delivered right now. Your account remains unverified.'
          )
        } else {
          showMsg('success', 'Account Created', data.message || 'Enter the 6-digit verification code sent to your email.')
        }
        return
      }
      completeAuth(data, rememberMe)
    } catch (e) {
      showMsg('error', 'Registration Failed', e?.message || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleVerifyEmail() {
    if (!email.trim() || !isValidEmail(email)) {
      setErrors({ email: 'Please enter a valid email address.' })
      return
    }
    if (!otp.trim() || otp.length !== 6) {
      showMsg('error', 'Invalid Code', 'Please enter the 6-digit verification code sent to your email.')
      return
    }
    setLoading(true)
    setMessage(null)
    try {
      await apiVerifyEmail({ email, otp })
      setOtp('')
      setMode('login')
      showMsg('success', 'Email Verified', 'Your email is verified. Please sign in.')
    } catch (e) {
      showMsg('error', 'Verification Failed', e?.message || 'Invalid or expired verification code.')
    } finally {
      setLoading(false)
    }
  }

  async function handleResendVerify() {
    if (otpCountdown > 0) return
    if (!email.trim() || !isValidEmail(email)) {
      setErrors({ email: 'Please enter a valid email address.' })
      return
    }
    setLoading(true)
    setMessage(null)
    try {
      await apiResendVerify({ email })
      setOtpCountdown(60)
      showMsg('success', 'Verification Code Sent', `If ${email} is unverified, a new 6-digit code has been sent.`)
    } catch (e) {
      showMsg('error', 'Resend Failed', e?.message || 'Unable to resend verification code.')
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
      completeAuth(data, rememberMe)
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
      case 'verify-email': return handleVerifyEmail()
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
    <div className="relative flex flex-1 flex-col min-h-screen min-h-[100dvh] w-full bg-background text-foreground overflow-x-clip">
      <div className="relative z-10 flex flex-1 flex-col w-full max-w-6xl mx-auto px-3.5 min-[375px]:px-4 sm:px-6 lg:px-8 pt-3 pb-6 sm:py-6 lg:py-8">
        {/* Top Utility & Brand Header */}
        <header className="flex items-center justify-between gap-2 pb-4 sm:pb-6 lg:pb-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 min-h-[44px] pr-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary min-w-0"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-card p-1">
              <img src="/resumePro.png" alt="Resume PRO" className="h-full w-full object-contain" />
            </span>
            <span className="text-base sm:text-lg font-semibold tracking-tight text-foreground truncate">
              Resume PRO
            </span>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 min-h-[44px] rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-muted hover:text-foreground hover:bg-surface-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Home</span>
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-card text-muted hover:text-foreground hover:bg-surface-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {resolvedTheme === 'dark' ? (
                <Moon className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Sun className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        {/* Main Content Area: centers vertically when viewport has space, scrolls cleanly on short screens / mobile keyboards */}
        <div className="flex-1 flex flex-col justify-center py-1 sm:py-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center w-full">
            {/* Left Column (Desktop Mode-Reactive Press Dossier Showcase) */}
            <div className="hidden lg:flex lg:col-span-6 flex-col justify-center space-y-6 min-w-0 pr-4 xl:pr-8 relative">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-4 rounded-3xl atelier-dot-grid opacity-45 [mask-image:radial-gradient(closest-side,black,transparent)]"
              />
              <div className="relative space-y-6">
                <div className="font-mono text-xs text-primary-text">
                  Resume &amp; Career Workspace
                </div>

                <div className="space-y-3">
                  <h2 className="font-display text-4xl xl:text-[3rem] font-normal tracking-tight leading-[1.08] text-foreground">
                    Create a resume that gets you{' '}
                    <em className="italic text-primary-text">hired</em>
                  </h2>
                  <p className="text-muted text-sm xl:text-base leading-relaxed max-w-md">
                    Build ATS-ready resumes with structured section editors, live A4 preview, cloud autosave, and targeted bullet coaching.
                  </p>
                </div>

                <SpatialTiltSurface maxTilt={2} className="relative pt-1 pb-2">
                  <RegistrationCorners />
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-4 top-0 bottom-4 rounded-xl border border-border bg-surface-elevated/80 -rotate-[1.4deg]"
                  />
                  <div className="relative z-10 rounded-xl border border-border bg-card p-5 shadow-card-hover space-y-4">
                    <div className="flex items-center justify-between border-b border-border pb-3">
                      <div>
                        <div className="font-mono text-[11px] text-primary-text">
                          {mode === 'register'
                            ? 'EDITION 02 · NEW CANDIDATE RECORD'
                            : mode === 'email-otp'
                              ? 'EDITION 03 · INSTANT PASSCODE'
                              : mode === 'forgot' || mode === 'reset-password'
                                ? 'EDITION 04 · RECOVERY AUDIT'
                                : 'EDITION 01 · ACTIVE WORKSPACE'}
                        </div>
                        <div className="text-sm font-medium text-foreground mt-0.5">
                          Export &amp; Parser Readiness
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-mono text-primary-text bg-primary/10 border border-primary/25 px-2.5 py-1 rounded-md">
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        A4 Verified
                      </span>
                    </div>

                    <div className="divide-y divide-border/70">
                      {[
                        { label: 'ATS Structure', spec: 'Single-flow reading tree' },
                        { label: 'AI Impact Metrics', spec: 'Truthful scope framing' },
                        { label: 'PDF & DOCX Export', spec: 'Fixed 210 × 297 mm bleed' },
                        { label: 'Cloud Versions', spec: 'Snapshots & skill evidence' },
                      ].map((row, idx) => (
                        <div key={row.label} className="py-2 flex items-center justify-between gap-3 text-xs">
                          <span className="flex items-center gap-2 font-medium text-foreground">
                            <span className="font-mono text-[10px] text-primary-text tabular-nums">
                              0{idx + 1}
                            </span>
                            {row.label}
                          </span>
                          <span className="font-mono text-[11px] text-muted">{row.spec}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </SpatialTiltSurface>
              </div>
            </div>

            {/* Right Column (Sign-In Card) */}
            <div className="col-span-1 lg:col-span-6 flex flex-col w-full max-w-[460px] mx-auto min-w-0">
              <div className="relative w-full rounded-2xl border border-border bg-card p-4 min-[375px]:p-6 sm:p-8 shadow-card">
                <div className="mb-5 sm:mb-6">
                  <h1 className="font-display text-2xl sm:text-[1.75rem] font-normal tracking-tight text-foreground mb-1.5">
                    {mode === 'login' && 'Sign in to Resume PRO'}
                    {mode === 'register' && 'Create your free account'}
                    {mode === 'verify-email' && 'Verify your email'}
                    {mode === 'email-otp' && 'Sign in with Email Code'}
                    {mode === 'forgot' && 'Reset Password'}
                    {mode === 'reset-password' && 'Set New Password'}
                  </h1>
                  <p className="text-sm sm:text-xs text-muted leading-relaxed break-words">
                    {mode === 'login' && 'Access your saved resumes, templates, and AI assistant.'}
                    {mode === 'register' && 'Start building ATS-ready resumes with cloud sync.'}
                    {mode === 'verify-email' && (
                      <>
                        Enter the 6-digit verification code sent to <span className="font-medium text-foreground break-all">{email}</span>.
                      </>
                    )}
                    {mode === 'email-otp' && 'Enter your email to receive a one-time 6-digit login code.'}
                    {mode === 'forgot' && 'Enter your registered email address to receive a 6-digit reset code.'}
                    {mode === 'reset-password' && (
                      <>
                        Enter the 6-digit code sent to <span className="font-medium text-foreground break-all">{email}</span> and choose a new password.
                      </>
                    )}
                  </p>
                </div>

                {(mode === 'login' || mode === 'register') && (
                  <div
                    role="tablist"
                    aria-label="Authentication mode"
                    className="grid grid-cols-2 gap-1 rounded-lg bg-surface p-1 mb-4 sm:mb-5 border border-border"
                  >
                    <AuthTab active={mode === 'login'} disabled={loading} onClick={() => changeMode('login')} icon={Lock}>
                      Login
                    </AuthTab>
                    <AuthTab active={mode === 'register'} disabled={loading} onClick={() => changeMode('register')} icon={User}>
                      Register
                    </AuthTab>
                  </div>
                )}

                {mode === 'login' && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      changeMode('email-otp')
                      if (email && isValidEmail(email)) setOtpSent(false)
                    }}
                    className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm sm:text-xs font-medium text-foreground hover:bg-surface-hover hover:border-primary/40 transition-colors mb-4 sm:mb-5 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <Mail className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-primary-text shrink-0" aria-hidden="true" />
                    <span>Sign in with email code</span>
                  </button>
                )}

                {isMotionDomAvailable() ? (
                  <AnimatePresence mode="wait">
                    {message && (
                      <div className="mb-4 sm:mb-5">
                        <AuthMessage
                          type={message.type}
                          title={message.title}
                          message={message.message}
                          onClose={() => setMessage(null)}
                        />
                      </div>
                    )}
                  </AnimatePresence>
                ) : (
                  message && (
                    <div className="mb-4 sm:mb-5">
                      <AuthMessage
                        type={message.type}
                        title={message.title}
                        message={message.message}
                        onClose={() => setMessage(null)}
                      />
                    </div>
                  )
                )}

                {resetSuccess ? (
                  <div className="text-center space-y-5 py-2">
                    <div className="inline-flex items-center justify-center h-14 w-14 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                      <Check className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <div className="space-y-2">
                      <h2 className="text-lg font-bold text-foreground">Password Updated</h2>
                      <p className="text-sm sm:text-xs text-muted leading-relaxed">
                        Your password has been reset. You can now sign in with your new credentials.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => changeMode('login')}
                      className="w-full min-h-[48px] bg-primary text-primary-foreground font-bold py-3 px-4 rounded-xl text-sm hover:brightness-110 transition"
                    >
                      Sign In Now
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} noValidate className="space-y-4">
                    {mode === 'register' && (
                      <AuthInput
                        label="Full Name"
                        name="name"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value)
                          if (errors.name) validateField('name', e.target.value)
                        }}
                        onBlur={() => validateField('name', name)}
                        placeholder="e.g. Aarav Sharma"
                        autoComplete="name"
                        enterKeyHint="next"
                        icon={User}
                        error={errors.name}
                        disabled={loading}
                      />
                    )}

                    <AuthInput
                      label="Email Address"
                      name="email"
                      type="email"
                      inputMode="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint={mode === 'forgot' ? 'send' : 'next'}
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

                    {((mode === 'email-otp' && otpSent) || mode === 'reset-password' || mode === 'verify-email') && (
                      <div className="space-y-2">
                        <AuthInput
                          label="6-Digit Security Code"
                          name="otp"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          autoComplete="one-time-code"
                          enterKeyHint={mode === 'email-otp' || mode === 'verify-email' ? 'done' : 'next'}
                          value={otp}
                          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="000000"
                          maxLength={6}
                          icon={Lock}
                          disabled={loading}
                          inputClassName={otp ? 'tracking-[0.22em] font-semibold' : ''}
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-0.5 pt-0.5">
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => changeMode('login')}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-1 -ml-1 text-muted hover:text-foreground transition font-medium disabled:opacity-50"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Back to Login</span>
                          </button>
                          {otpCountdown > 0 ? (
                            <span className="text-muted font-medium py-1.5">Resend in {otpCountdown}s</span>
                          ) : (
                            <button
                              type="button"
                              disabled={loading}
                              onClick={
                                mode === 'reset-password'
                                  ? handleForgotPassword
                                  : mode === 'verify-email'
                                    ? handleResendVerify
                                    : handleEmailLoginRequest
                              }
                              className="inline-flex min-h-[36px] items-center rounded-lg px-1.5 -mr-1.5 text-primary-text hover:underline font-bold disabled:opacity-50"
                            >
                              Resend Code
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {['login', 'register', 'reset-password'].includes(mode) && (
                      <div className="space-y-3">
                        <AuthInput
                          label={mode === 'reset-password' ? 'New Password' : 'Password'}
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => {
                            const nextPw = e.target.value
                            setPassword(nextPw)
                            if (errors.password) validateField('password', nextPw)
                            if (errors.confirmPassword && confirmPassword) {
                              validateField('confirmPassword', confirmPassword, nextPw)
                            }
                          }}
                          onBlur={() => validateField('password', password)}
                          placeholder="••••••••"
                          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                          enterKeyHint={mode === 'login' ? 'done' : 'next'}
                          icon={Lock}
                          error={errors.password}
                          disabled={loading}
                          showPasswordToggle
                          onTogglePassword={() => setShowPassword((prev) => !prev)}
                          showPasswordState={showPassword}
                        />

                        {(mode === 'register' || mode === 'reset-password') && password.length > 0 && (
                          <div className="bg-surface-elevated border border-border rounded-xl p-3 space-y-2" aria-live="polite">
                            <div className="flex justify-between items-center text-[11px] font-bold text-muted uppercase tracking-wider">
                              <span>Password Strength</span>
                              <span
                                className={
                                  score >= 80
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : score >= 50
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }
                              >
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
                        name="confirmPassword"
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value)
                          if (errors.confirmPassword) validateField('confirmPassword', e.target.value)
                        }}
                        onBlur={() => validateField('confirmPassword', confirmPassword)}
                        placeholder="••••••••"
                        autoComplete="new-password"
                        enterKeyHint="done"
                        icon={Lock}
                        error={errors.confirmPassword}
                        disabled={loading}
                        showPasswordToggle
                        onTogglePassword={() => setShowConfirmPassword((prev) => !prev)}
                        showPasswordState={showConfirmPassword}
                      />
                    )}

                    {mode === 'register' && (
                      <div className="space-y-1.5 pt-0.5">
                        <label className="flex items-start gap-2.5 py-1 text-xs text-muted cursor-pointer select-none leading-relaxed">
                          <input
                            type="checkbox"
                            checked={termsAccepted}
                            onChange={(e) => {
                              setTermsAccepted(e.target.checked)
                              if (e.target.checked && errors.terms) {
                                setErrors((prev) => {
                                  const next = { ...prev }
                                  delete next.terms
                                  return next
                                })
                              }
                            }}
                            disabled={loading}
                            className="mt-0.5 h-4 w-4 shrink-0 accent-primary rounded border-input"
                          />
                          <span>
                            I agree to the{' '}
                            <a
                              href="/terms"
                              target="_blank"
                              rel="noreferrer"
                              className="text-foreground underline decoration-border underline-offset-2 hover:text-primary-text hover:decoration-primary-text font-semibold transition"
                            >
                              Terms of Service
                            </a>{' '}
                            and{' '}
                            <a
                              href="/privacy"
                              target="_blank"
                              rel="noreferrer"
                              className="text-foreground underline decoration-border underline-offset-2 hover:text-primary-text hover:decoration-primary-text font-semibold transition"
                            >
                              Privacy Policy
                            </a>.
                          </span>
                        </label>
                        {errors.terms && (
                          <p role="alert" className="text-rose-600 dark:text-rose-400 text-xs flex items-start gap-1.5 font-medium">
                            <Info className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{errors.terms}</span>
                          </p>
                        )}
                      </div>
                    )}

                    {mode === 'login' && (
                      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-0.5 pt-0.5">
                        <label className="inline-flex min-h-[40px] items-center gap-2.5 py-1 text-sm sm:text-xs text-muted cursor-pointer select-none font-medium">
                          <input
                            type="checkbox"
                            checked={rememberMe}
                            onChange={(e) => setRememberMe(e.target.checked)}
                            disabled={loading}
                            className="h-4 w-4 shrink-0 accent-primary rounded border-input"
                          />
                          <span>Remember session</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => changeMode('forgot')}
                          disabled={loading}
                          className="inline-flex min-h-[40px] items-center py-1 px-1 -mr-1 text-sm sm:text-xs text-muted hover:text-primary-text font-semibold transition rounded-lg disabled:opacity-50"
                        >
                          Forgot password?
                        </button>
                      </div>
                    )}

                    <div className="pt-1 space-y-4">
                      {['login', 'register'].includes(mode) && (
                        <>
                          <LoadingButton
                            type="submit"
                            loading={loading}
                            disabled={loading}
                            aria-busy={loading}
                            className="h-12 w-full bg-primary text-primary-foreground font-medium hover:bg-primary-hover transition-colors rounded-lg flex items-center justify-center text-sm"
                          >
                            <span>
                              {loading
                                ? mode === 'register'
                                  ? 'Creating account…'
                                  : 'Signing in…'
                                : mode === 'register'
                                ? 'Create Account'
                                : 'Sign In'}
                            </span>
                            {!loading && <ArrowRight className="ml-2 h-4 w-4 shrink-0" aria-hidden="true" />}
                          </LoadingButton>

                          <div className="relative my-3.5">
                            <div className="absolute inset-0 flex items-center" aria-hidden="true">
                              <div className="w-full border-t border-border" />
                            </div>
                            <div className="relative flex justify-center text-xs">
                              <span className="bg-card px-3 text-muted font-medium">Or continue with</span>
                            </div>
                          </div>

                          {googleEnabled && googleClientId ? (
                            <div className="w-full min-w-0 flex justify-center">
                              <div
                                ref={googleButtonRef}
                                className="w-full max-w-full min-h-[44px] flex justify-center overflow-hidden"
                              />
                            </div>
                          ) : (
                            <div className="space-y-1.5">
                              <button
                                type="button"
                                disabled
                                aria-disabled="true"
                                title="Google Sign-In requires VITE_GOOGLE_CLIENT_ID and GOOGLE_CLIENT_ID configuration"
                                className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-border bg-surface-elevated px-4 py-2.5 text-sm sm:text-xs font-semibold text-muted opacity-60 cursor-not-allowed"
                              >
                                <GoogleIcon className="h-4 w-4 shrink-0" />
                                <span className="truncate">Continue with Google (Unavailable)</span>
                              </button>
                              <p className="text-[11px] sm:text-[10px] text-center text-muted leading-snug px-1">
                                Google OAuth is disabled until client credentials are configured.
                              </p>
                            </div>
                          )}
                        </>
                      )}

                      {mode === 'verify-email' && (
                        <LoadingButton
                          type="submit"
                          loading={loading}
                          disabled={loading}
                          aria-busy={loading}
                          className="h-12 w-full bg-primary text-primary-foreground font-medium rounded-lg text-sm hover:bg-primary-hover transition-colors"
                        >
                          <span>{loading ? 'Verifying…' : 'Verify Email'}</span>
                          {!loading && <ArrowRight className="ml-2 h-4 w-4 shrink-0" aria-hidden="true" />}
                        </LoadingButton>
                      )}

                      {mode === 'email-otp' && (
                        <div className="space-y-2.5">
                          <LoadingButton
                            type="submit"
                            loading={loading}
                            disabled={loading}
                            aria-busy={loading}
                            className="h-12 w-full bg-primary text-primary-foreground font-medium rounded-lg text-sm hover:bg-primary-hover transition-colors"
                          >
                            <span>
                              {loading
                                ? otpSent
                                  ? 'Verifying…'
                                  : 'Sending code…'
                                : otpSent
                                ? 'Verify & Sign In'
                                : 'Send 6-Digit Code'}
                            </span>
                            {!loading && <ArrowRight className="ml-2 h-4 w-4 shrink-0" aria-hidden="true" />}
                          </LoadingButton>
                          {!otpSent && (
                            <button
                              type="button"
                              disabled={loading}
                              onClick={() => changeMode('login')}
                              className="w-full min-h-[44px] flex items-center justify-center rounded-lg text-sm sm:text-xs text-muted hover:text-foreground hover:bg-surface-hover/60 transition font-medium disabled:opacity-50"
                            >
                              Back to Password Login
                            </button>
                          )}
                        </div>
                      )}

                      {mode === 'forgot' && (
                        <div className="space-y-2.5">
                          <LoadingButton
                            type="submit"
                            loading={loading}
                            disabled={loading}
                            aria-busy={loading}
                            className="h-12 w-full bg-primary text-primary-foreground font-medium rounded-lg text-sm hover:bg-primary-hover transition-colors"
                          >
                            <span>{loading ? 'Sending code…' : 'Send Reset Code'}</span>
                            {!loading && <Send className="ml-2 h-4 w-4 shrink-0" aria-hidden="true" />}
                          </LoadingButton>
                          <button
                            type="button"
                            onClick={() => changeMode('login')}
                            disabled={loading}
                            className="w-full min-h-[44px] flex items-center justify-center rounded-lg text-sm sm:text-xs text-muted hover:text-foreground hover:bg-surface-hover/60 transition font-medium disabled:opacity-50"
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
                          aria-busy={loading}
                          className="h-12 w-full bg-primary text-primary-foreground font-medium rounded-lg text-sm hover:bg-primary-hover transition-colors"
                        >
                          <span>{loading ? 'Updating password…' : 'Reset Password'}</span>
                          {!loading && <ArrowRight className="ml-2 h-4 w-4 shrink-0" aria-hidden="true" />}
                        </LoadingButton>
                      )}
                    </div>
                  </form>
                )}

                {!resetSuccess && (
                  <div className="mt-5 pt-4 border-t border-border/70 text-center text-sm sm:text-xs text-muted">
                    {mode === 'login' && (
                      <p>
                        New to Resume PRO?{' '}
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => changeMode('register')}
                          className="inline-flex min-h-[36px] items-center text-primary-text hover:underline font-medium ml-0.5 disabled:opacity-50"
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
                          disabled={loading}
                          onClick={() => changeMode('login')}
                          className="inline-flex min-h-[36px] items-center text-primary-text hover:underline font-medium ml-0.5 disabled:opacity-50"
                        >
                          Sign in
                        </button>
                      </p>
                    )}
                    {(mode === 'email-otp' || mode === 'forgot' || mode === 'reset-password' || mode === 'verify-email') && (
                      <p>
                        Remember your password?{' '}
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => changeMode('login')}
                          className="inline-flex min-h-[36px] items-center text-primary-text hover:underline font-medium ml-0.5 disabled:opacity-50"
                        >
                          Sign in
                        </button>
                      </p>
                    )}
                  </div>
                )}
              </div>

              <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-muted text-center px-2">
                <ShieldCheck className="h-3.5 w-3.5 text-primary-text shrink-0" aria-hidden="true" />
                <span>Protected workspace &bull; Cloud-synced resumes</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
