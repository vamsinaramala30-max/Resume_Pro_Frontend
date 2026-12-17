import { useMemo, useState, useRef, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  X,
  Send,
  Loader2,
  AlertCircle,
  Sparkles,
  FileText,
  Target,
  BookOpen,
  Code,
  Mail,
  HelpCircle,
  RefreshCw,
} from 'lucide-react'
import { apiAIChat, apiAIDiagnostic } from '../../lib/api.js'
import { readJSON, STORAGE_KEYS } from '../../lib/storage.js'
import { useAuth } from '../../lib/authStore.js'
import { buildAiProfileContext, buildChatPayloadMessages } from '../../lib/ai/tailorHelpers.js'
import { formatAIErrorState } from '../../lib/ai/chatHelpers.js'

const QUICK_ACTIONS = [
  { id: 'objective', label: 'Review Profile', icon: BookOpen, prompt: 'Review my resume profile and suggest the highest-impact improvements, explaining why each helps.' },
  { id: 'ats', label: 'Improve ATS Score', icon: Target, prompt: 'How can I improve my ATS compatibility based on my current resume? Give specific, truthful suggestions.' },
  { id: 'summary', label: 'Write Summary', icon: FileText, prompt: 'Draft a crisp 2-4 sentence professional summary based strictly on my current resume profile.' },
  { id: 'skills', label: 'Skill Gaps', icon: Code, prompt: 'Which skills from my target role are missing or under-emphasized in my profile?' },
  { id: 'cover', label: 'Cover Letter Tips', icon: Mail, prompt: 'Outline key talking points for a cover letter based on my actual experience.' },
  { id: 'interview', label: 'Interview Prep', icon: HelpCircle, prompt: 'What interview questions should I prepare for based on the projects and roles on my resume?' },
]

export default function AIAssistantModal({ onClose }) {
  const { user, token } = useAuth()
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: "Welcome to ResumeCopilot! I can review your resume profile, explain ATS improvements, suggest career positioning, and help with interview prep without inventing facts.\n\nTry a quick action below or ask your question!",
    },
  ])

  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [errorInfo, setErrorInfo] = useState(null)
  const [retryUntil, setRetryUntil] = useState(0)
  const [cooldownSeconds, setCooldownSeconds] = useState(0)
  const [lastFailedText, setLastFailedText] = useState('')
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)
  const inFlightRef = useRef(false)
  const abortControllerRef = useRef(null)
  const requestIdRef = useRef(0)

  const headerTitle = useMemo(() => 'ResumeCopilot AI', [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    inputRef.current?.focus()
    return () => abortControllerRef.current?.abort()
  }, [])

  useEffect(() => {
    if (!retryUntil || retryUntil <= Date.now()) {
      setCooldownSeconds(0)
      return undefined
    }
    const update = () => {
      const remaining = Math.max(0, Math.ceil((retryUntil - Date.now()) / 1000))
      setCooldownSeconds(remaining)
      if (remaining <= 0) setRetryUntil(0)
    }
    update()
    const id = window.setInterval(update, 500)
    return () => window.clearInterval(id)
  }, [retryUntil])

  const sendMessage = async (userContent, { isRetry = false } = {}) => {
    const messageText = String(userContent || '').trim()
    if (!messageText || inFlightRef.current || busy) return
    if (cooldownSeconds > 0 || (retryUntil && retryUntil > Date.now())) return
    if (!token) {
      setErrorInfo({ kind: 'auth', message: 'Please sign in to use ResumeCopilot AI.', retryable: false })
      return
    }

    inFlightRef.current = true
    const reqId = ++requestIdRef.current
    const controller = new AbortController()
    abortControllerRef.current = controller

    setErrorInfo(null)
    setLastFailedText('')
    const chatMessages = buildChatPayloadMessages(messages, isRetry ? '' : messageText, 20)
    if (!isRetry) {
      setMessages((prev) => [...prev, { id: 'u_' + Date.now(), role: 'user', text: messageText }])
      setInput('')
    }
    setBusy(true)

    try {
      const storedDraft = readJSON(STORAGE_KEYS.resumeDraftWorkspace, null)
      const resumeDraft = storedDraft?.data || storedDraft || readJSON(STORAGE_KEYS.resume, {})
      const resumeContext = buildAiProfileContext(resumeDraft, user)

      const response = await apiAIChat(chatMessages, resumeContext, { signal: controller.signal })
      if (requestIdRef.current !== reqId) return
      if (response?.message) {
        setMessages((prev) => [...prev, { id: 'a_' + Date.now(), role: 'assistant', text: response.message }])
      } else {
        setErrorInfo({ kind: 'error', message: 'AI returned an empty response. Please retry.', retryable: true })
        setLastFailedText(messageText)
      }
    } catch (err) {
      if (err?.name === 'AbortError' || requestIdRef.current !== reqId) return
      const formatted = formatAIErrorState(err, 'Failed to connect to AI service.')
      setErrorInfo(formatted)
      setLastFailedText(messageText)
      if (formatted.kind === 'rate_limit' && formatted.retryAfterSeconds > 0) {
        setRetryUntil(Date.now() + formatted.retryAfterSeconds * 1000)
      }
    } finally {
      if (requestIdRef.current === reqId) {
        inFlightRef.current = false
        abortControllerRef.current = null
        setBusy(false)
      }
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    sendMessage(input)
  }

  const handleRetry = () => {
    if (lastFailedText) {
      sendMessage(lastFailedText, { isRetry: true })
    }
  }

  const runDeterministicAudit = async () => {
    if (inFlightRef.current || busy || !token) return
    inFlightRef.current = true
    setBusy(true)
    setErrorInfo(null)
    try {
      const storedDraft = readJSON(STORAGE_KEYS.resumeDraftWorkspace, null)
      const resumeDraft = storedDraft?.data || storedDraft || readJSON(STORAGE_KEYS.resume, {})
      const res = await apiAIDiagnostic(resumeDraft, resumeDraft?.meta?.targetJobDescription || '')
      const report = res?.report || res?.diagnostic
      if (!report) throw new Error('No diagnostic data returned.')
      const topSteps = (report.suggestions || []).slice(0, 3).map((s, i) => `${i + 1}. ${s.title || s}: ${s.action || ''}`).join('\n')
      const summaryLines = [
        `Deterministic Resume Audit (Zero-Cost Mode):`,
        `• ATS Readiness: ${report.atsScore}% (${report.grade}) — Structure ${report.structureScore}%, Readability ${report.readabilityScore}%`,
        report.missingInformation?.length
          ? `• Missing fields: ${report.missingInformation.slice(0, 4).map((m) => m.message).join('; ')}`
          : '• Core contact & sections are present.',
        topSteps ? `\nTop improvements:\n${topSteps}` : '',
      ].filter(Boolean).join('\n')
      setMessages((prev) => [...prev, { id: 'a_' + Date.now(), role: 'assistant', text: summaryLines }])
    } catch (err) {
      setErrorInfo(formatAIErrorState(err, 'Unable to run deterministic resume audit.'))
    } finally {
      inFlightRef.current = false
      setBusy(false)
    }
  }

  return (
    <motion.div
      className="fixed inset-0 z-[2000] flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      <motion.div
        className="relative w-full max-w-2xl h-[min(640px,calc(100dvh-2rem))] rounded-2xl border border-border bg-card shadow-card-hover overflow-hidden flex flex-col"
        initial={{ y: 8, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-surface-elevated border border-border flex items-center justify-center text-primary-text">
              <Sparkles className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div>
              <div className="font-medium text-base text-foreground">{headerTitle}</div>
              <div className="text-xs text-muted">Context-aware career and resume assistant</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg border border-border bg-surface-elevated hover:bg-surface-hover transition-colors flex items-center justify-center text-muted hover:text-foreground"
            aria-label="Close"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 custom-scrollbar">
          {messages.map((m) => (
            <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
              <div
                className={
                  m.role === 'user'
                    ? 'max-w-[85%] rounded-xl px-4 py-2.5 bg-primary text-primary-foreground font-medium'
                    : 'max-w-[85%] rounded-xl px-4 py-2.5 bg-surface-elevated border border-border text-foreground'
                }
              >
                <div className="text-sm leading-relaxed whitespace-pre-wrap break-words">{m.text}</div>
              </div>
            </div>
          ))}

          {busy && (
            <div className="flex justify-start">
              <div className="max-w-[85%] rounded-xl px-4 py-2.5 bg-surface-elevated border border-border">
                <div className="flex items-center gap-2 text-muted">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-sm">Thinking</span>
                </div>
              </div>
            </div>
          )}

          {errorInfo && (
            <div className="flex justify-center">
              <div role="alert" className="flex flex-wrap items-center gap-2 px-4 py-2 rounded-lg bg-error/10 border border-error/25 text-error max-w-full">
                <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                <span className="text-sm break-words">{errorInfo.message}</span>
                {errorInfo.kind === 'unavailable' && token && (
                  <button
                    type="button"
                    onClick={runDeterministicAudit}
                    disabled={busy}
                    className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 bg-primary text-primary-foreground rounded text-xs font-medium transition-colors"
                  >
                    Run Free ATS Audit
                  </button>
                )}
                {errorInfo.retryable && lastFailedText && (
                  <button
                    type="button"
                    onClick={handleRetry}
                    disabled={busy || cooldownSeconds > 0}
                    className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 bg-error/15 hover:bg-error/25 disabled:opacity-50 rounded text-xs font-medium transition-colors"
                    aria-label="Retry"
                  >
                    <RefreshCw className="w-3 h-3" strokeWidth={1.5} />
                    {cooldownSeconds > 0 ? `Retry in ${cooldownSeconds}s` : 'Retry'}
                  </button>
                )}
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {messages.length <= 1 && !busy && (
          <div className="px-5 pb-2 flex-shrink-0">
            <div className="text-xs text-muted mb-2 font-medium">Quick prompts</div>
            <div className="flex flex-wrap gap-2">
              {QUICK_ACTIONS.slice(0, 4).map((action) => (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => sendMessage(action.prompt)}
                  disabled={busy || cooldownSeconds > 0}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-surface-elevated border border-border text-foreground hover:bg-surface-hover transition-colors disabled:opacity-50"
                >
                  <action.icon className="w-3.5 h-3.5 text-muted" strokeWidth={1.5} />
                  {action.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="px-5 py-4 border-t border-border flex-shrink-0">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={cooldownSeconds > 0 ? `Rate limited — wait ${cooldownSeconds}s` : 'Ask about your resume or career'}
              disabled={busy}
              className="min-w-0 flex-1 px-3.5 py-2.5 rounded-lg bg-surface border border-input text-base sm:text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-primary transition-colors disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={busy || cooldownSeconds > 0 || !input.trim()}
              className="px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center min-w-[64px]"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" strokeWidth={1.5} />}
            </button>
          </form>
        </div>
      </motion.div>
    </motion.div>
  )
}
