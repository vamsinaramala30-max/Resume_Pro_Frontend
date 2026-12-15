import { useEffect, useMemo, useState, useRef } from 'react'
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Mail, ArrowLeft, ArrowRight, RefreshCw, CheckCircle, XCircle, Sparkles, Timer, ChevronLeft } from 'lucide-react'
import { apiEmailLoginRequest, apiEmailLoginVerify } from '../lib/api.js'
import { setAuthSession } from '../lib/authStore.js'
import { isValidEmail } from '../lib/validators.js'
import LoadingButton from '../components/LoadingButton.jsx'
import FloatingInput from '../components/FloatingInput.jsx'

// Glass card component
function GlassCard({ children, className = '' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className={`relative rounded-[2rem] border border-border bg-card shadow-card p-6 ${className}`}
    >
      {children}
    </motion.div>
  )
}

// Floating background shapes
function FloatingShapes() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <motion.div
        animate={{
          y: [0, -30, 0],
          x: [0, 20, 0],
          rotate: [0, 15, 0],
        }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-20 -left-20 h-64 w-64 rounded-full bg-royal-gold/10 blur-3xl"
      />
      <motion.div
        animate={{
          y: [0, 40, 0],
          x: [0, -30, 0],
          scale: [1, 1.2, 1],
        }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
        className="absolute top-1/3 right-[-10%] h-72 w-72 rounded-full bg-sky-500/10 blur-3xl"
      />
      <motion.div
        animate={{
          y: [0, -20, 0],
          x: [0, 15, 0],
        }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
        className="absolute bottom-20 left-1/4 h-48 w-48 rounded-full bg-violet-500/10 blur-3xl"
      />
      {/* Floating particles */}
      {[...Array(6)].map((_, i) => (
        <motion.div
          key={i}
          animate={{
            y: [0, -100, 0],
            opacity: [0, 1, 0],
          }}
          transition={{
            duration: 8 + i * 2,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: i * 1.5,
          }}
          className="absolute bottom-0 h-2 w-2 rounded-full bg-royal-gold/40"
          style={{ left: `${15 + i * 15}%` }}
        />
      ))}
    </div>
  )
}

// Toast/Message component
function AuthMessage({ type, title, message, onClose }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className={`flex items-start gap-3 rounded-2xl border p-4 ${
        type === 'success'
          ? 'border-emerald-500/30 bg-emerald-500/10'
          : type === 'error'
          ? 'border-red-500/30 bg-red-500/10'
          : 'border-sky-500/30 bg-sky-500/10'
      }`}
    >
      {type === 'success' ? (
        <CheckCircle className="h-5 w-5 flex-shrink-0 text-emerald-400" />
      ) : type === 'error' ? (
        <XCircle className="h-5 w-5 flex-shrink-0 text-red-400" />
      ) : (
        <Sparkles className="h-5 w-5 flex-shrink-0 text-sky-400" />
      )}
      <div className="flex-1">
        <div className={`font-semibold ${type === 'error' ? 'text-error' : type === 'success' ? 'text-success' : 'text-info'}`}>
          {title}
        </div>
        <div className="text-sm text-muted-foreground">{message}</div>
      </div>
      {onClose && (
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
          <XCircle className="h-5 w-5" />
        </button>
      )}
    </motion.div>
  )
}

// Single OTP Input Box
function OtpInput({ value, onChange, onKeyDown, index, inputRef }) {
  return (
    <input
      ref={inputRef}
      type="text"
      inputMode="numeric"
      maxLength={1}
      value={value}
      onChange={(e) => {
        const val = e.target.value.replace(/\D/g, '')
        onChange(index, val)
      }}
      onKeyDown={(e) => onKeyDown(e, index)}
      className="h-12 w-full max-w-[46px] min-w-[36px] sm:h-14 sm:max-w-[48px] rounded-xl sm:rounded-2xl border border-input bg-surface text-center text-lg sm:text-xl font-bold text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
      placeholder="*"
      aria-label={`OTP digit ${index + 1}`}
      autoComplete="one-time-code"
    />
  )
}

export default function OtpVerify({ onVerified, email: propEmail, onResend, onBack }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()

  // Get email from props, search params, or state
  const email = propEmail || searchParams.get('email') || (location.state?.email) || ''

  const [otp, setOtp] = useState(['', '', '', '', '', ''])
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState(null)
  const [otpCountdown, setOtpCountdown] = useState(0)

  const inputRefs = useRef([])

  // Focus first input on mount
  useEffect(() => {
    inputRefs.current[0]?.focus()
  }, [])

  // OTP countdown timer
  useEffect(() => {
    if (otpCountdown <= 0) return
    const timer = setInterval(() => {
      setOtpCountdown((prev) => Math.max(0, prev - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [otpCountdown])

  const handleOtpChange = (index, value) => {
    const newOtp = [...otp]
    newOtp[index] = value.slice(-1) // Only take last character
    setOtp(newOtp)

    // Auto move to next field
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handleKeyDown = (e, index) => {
    if (e.key === 'Backspace') {
      if (!otp[index] && index > 0) {
        // Move to previous field if current is empty
        inputRefs.current[index - 1]?.focus()
      }
    }
  }

  const otpString = otp.join('')

  const handleVerify = async () => {
    if (!email || !isValidEmail(email)) {
      setMessage({ type: 'error', title: 'Missing email', message: 'Please return to Sign In and enter a valid email address.' })
      return
    }
    if (otpString.length !== 6) {
      setMessage({ type: 'error', title: 'Invalid code', message: 'Please enter all 6 digits' })
      return
    }

    setLoading(true)
    try {
      if (onVerified) {
        await onVerified(email, otpString)
      } else {
        const data = await apiEmailLoginVerify({ email, otp: otpString, rememberMe: true })
        setAuthSession({
          token: data.token,
          user: data.user,
          rememberMe: true,
          createdAt: Date.now(),
        })
      }

      setMessage({ type: 'success', title: 'Verified!', message: 'Redirecting to dashboard...' })

      // Navigate after short delay
      setTimeout(() => {
        navigate('/select', { replace: true })
      }, 1000)
    } catch (e) {
      setMessage({ type: 'error', title: 'Verification failed', message: e.message || 'Invalid or expired code' })
      // Clear OTP inputs
      setOtp(['', '', '', '', '', ''])
      inputRefs.current[0]?.focus()
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    if (otpCountdown > 0) return
    if (!email || !isValidEmail(email)) {
      setMessage({ type: 'error', title: 'Missing email', message: 'Please return to Sign In and enter a valid email address.' })
      return
    }

    setLoading(true)
    try {
      if (onResend) {
        await onResend(email)
      } else {
        await apiEmailLoginRequest({ email })
      }

      setMessage({ type: 'success', title: 'Code sent', message: 'Check your email for a new code' })
      setOtpCountdown(60)
    } catch (e) {
      setMessage({ type: 'error', title: 'Failed', message: e.message || 'Could not send verification code' })
    } finally {
      setLoading(false)
    }
  }

  const handleBackClick = () => {
    if (onBack) {
      onBack()
    } else {
      navigate('/auth', { state: { email } })
    }
  }

  return (
    <div className="relative flex flex-col justify-center min-h-[calc(100dvh-10rem)] bg-background text-foreground overflow-x-clip">
      {/* Animated Background */}
      <FloatingShapes />

      <div className="relative z-10 mx-auto w-full flex flex-col items-center justify-center px-1 sm:px-4 py-4 sm:py-8 lg:py-12">
        {/* Glass Card */}
        <GlassCard className="w-full max-w-md mx-auto p-4 min-[375px]:p-6 sm:p-8">
          {/* Header */}
          <div className="mb-6 space-y-3 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-royal-gold/15 overflow-hidden p-2">
              <img src="/resumePro.png" alt="Resume PRO Logo" className="h-full w-full object-contain" />
            </div>
            <div className="text-2xl font-black text-foreground">Verify your email</div>
            <p className="text-sm text-muted-foreground">
              We sent a verification code to<br />
              <span className="font-medium text-primary-text break-all">{email}</span>
            </p>
          </div>

          {/* Message */}
          <AnimatePresence>
            {message && (
              <AuthMessage
                type={message.type}
                title={message.title}
                message={message.message}
                onClose={() => setMessage(null)}
              />
            )}
          </AnimatePresence>

          {/* OTP Input Boxes */}
          <div className="mt-6">
            <div className="flex justify-center gap-1.5 sm:gap-2">
              {otp.map((digit, i) => (
                <OtpInput
                  key={i}
                  index={i}
                  value={digit}
                  onChange={handleOtpChange}
                  onKeyDown={handleKeyDown}
                  inputRef={(el) => (inputRefs.current[i] = el)}
                />
              ))}
            </div>
          </div>

          {/* Timer / Resend */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-sm">
            <button
              type="button"
              onClick={handleBackClick}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-lg px-1 -ml-1 text-muted-foreground hover:text-foreground transition"
            >
              <ChevronLeft className="h-4 w-4" />
              Back to Sign In
            </button>
            {otpCountdown > 0 ? (
              <div className="flex items-center gap-1 py-2 text-muted-foreground">
                <Timer className="h-4 w-4" />
                Resend in {otpCountdown}s
              </div>
            ) : (
              <button
                type="button"
                onClick={handleResend}
                disabled={loading}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-lg px-1 -mr-1 text-primary-text hover:text-foreground transition disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                Resend code
              </button>
            )}
          </div>

          {/* Verify Button */}
          <div className="mt-6 sm:mt-8">
            <LoadingButton
              onClick={handleVerify}
              loading={loading}
              disabled={loading || otpString.length !== 6}
              className="w-full h-12"
            >
              Verify & Continue
              <ArrowRight className="ml-2 h-4 w-4" />
            </LoadingButton>
          </div>

          {/* Note */}
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Code expires in 10 minutes
          </p>
        </GlassCard>
      </div>
    </div>
  )
}