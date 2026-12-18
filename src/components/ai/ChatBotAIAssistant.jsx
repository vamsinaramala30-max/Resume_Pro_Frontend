import { useEffect, useRef, useState, memo, useCallback } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  X,
  Send,
  Trash2,
  Copy,
  Check,
  RefreshCw,
  Loader2,
  Sparkles,
  MessageSquare,
  AlertCircle,
} from 'lucide-react'

import { apiAIChat, apiAIDiagnostic, apiAIUsage } from '../../lib/api.js'
import { readJSON, STORAGE_KEYS } from '../../lib/storage.js'
import { useAuth } from '../../lib/authStore.js'
import { buildAiProfileContext, buildChatPayloadMessages } from '../../lib/ai/tailorHelpers.js'
import { formatAIErrorState } from '../../lib/ai/chatHelpers.js'
import { EDITORIAL_EASE, isMotionDomAvailable } from '../../lib/motionConfig.js'
import AIQuotaBadge from './AIQuotaBadge.jsx'

const STORAGE_KEY = 'resumepro_ai_chat_v1'

const QUICK_ACTIONS = [
  { text: 'Review my current resume profile and tell me the top 3 improvements and why each matters.', label: 'Review Profile' },
  { text: 'What ATS keywords should I add based on my current skills and target role?', label: 'ATS Keywords' },
  { text: 'Help me strengthen my experience bullets without inventing metrics.', label: 'Strengthen Bullets' },
  { text: 'Suggest next career steps or projects based on my background.', label: 'Career Advice' },
]

const DEFAULT_WELCOME = {
  id: 'welcome',
  role: 'assistant',
  text: "ResumeCopilot reads your active resume draft and profile to help with impact bullets, ATS keyword fit, and career prep.\n\nAsk a question or pick a quick action below.",
  timestamp: Date.now(),
}

const ChatBotAIAssistant = memo(function ChatBotAIAssistant() {
  const { user, token } = useAuth()
  const shouldReduceMotion = useReducedMotion()
  const canMotion = isMotionDomAvailable() && !shouldReduceMotion
  const abortControllerRef = useRef(null)
  const inFlightRef = useRef(false)
  const requestIdRef = useRef(0)
  const rootRef = useRef(null)
  const listRef = useRef(null)
  const inputRef = useRef(null)
  const openedAtRef = useRef(0)
  const lastScrollYRef = useRef(0)
  const lastInputFocusAtRef = useRef(0)

  const [open, setOpen] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return false
      const parsed = JSON.parse(raw)
      return Boolean(parsed?.open)
    } catch {
      return false
    }
  })

  const [messages, setMessages] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed?.messages) && parsed.messages.length > 0) return parsed.messages
      }
    } catch {
      // ignore
    }
    return [DEFAULT_WELCOME]
  })

  const [input, setInput] = useState('')
  const [isThinking, setIsThinking] = useState(false)
  const [errorInfo, setErrorInfo] = useState(null)
  const [retryUntil, setRetryUntil] = useState(0)
  const [cooldownSeconds, setCooldownSeconds] = useState(0)
  const [lastFailedText, setLastFailedText] = useState('')
  const [copiedId, setCopiedId] = useState(null)
  const [quotaInfo, setQuotaInfo] = useState({ usage: null, available: null, loading: false, error: '' })
  const toggleBtnRef = useRef(null)
  const prevUserIdRef = useRef(user?.id || null)

  // Clear in-memory chat history & quota state on logout or user switch
  useEffect(() => {
    const curUserId = user?.id || null
    if (prevUserIdRef.current && prevUserIdRef.current !== curUserId) {
      requestIdRef.current += 1
      abortControllerRef.current?.abort()
      abortControllerRef.current = null
      inFlightRef.current = false
      setIsThinking(false)
      setMessages([DEFAULT_WELCOME])
      setQuotaInfo({ usage: null, available: null, loading: false, error: '' })
      setErrorInfo(null)
      setRetryUntil(0)
      setCooldownSeconds(0)
      setLastFailedText('')
    }
    prevUserIdRef.current = curUserId
  }, [user?.id])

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

  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined
    openedAtRef.current = Date.now()
    lastScrollYRef.current = window.scrollY

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        toggleBtnRef.current?.focus?.()
      }
    }
    const onPointerDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    const onWindowScroll = () => {
      const now = Date.now()
      if (now - openedAtRef.current < 250 || now - lastInputFocusAtRef.current < 350) {
        lastScrollYRef.current = window.scrollY
        return
      }
      if (Math.abs(window.scrollY - lastScrollYRef.current) >= 12) {
        setOpen(false)
      }
    }

    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('scroll', onWindowScroll, { passive: true })
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('scroll', onWindowScroll)
    }
  }, [open])

  const fetchQuota = useCallback(async () => {
    if (!token) return
    setQuotaInfo((prev) => ({ ...prev, loading: true, error: '' }))
    try {
      const res = await apiAIUsage()
      setQuotaInfo({
        usage: res?.usage || null,
        available: res?.available ?? true,
        loading: false,
        error: '',
      })
    } catch (err) {
      setQuotaInfo((prev) => ({
        ...prev,
        loading: false,
        error: err?.message || 'Unable to fetch quota',
      }))
    }
  }, [token])

  useEffect(() => {
    if (open && token) {
      fetchQuota()
    }
  }, [open, token, fetchQuota])

  // Persist conversation
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ open, messages: messages.slice(-40) }))
    } catch {
      // ignore
    }
  }, [open, messages])

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (!open) return
    listRef.current?.scrollTo?.({ top: 999999, behavior: 'smooth' })
  }, [open, messages])

  // Focus input when opened
  useEffect(() => {
    if (open) inputRef.current?.focus?.({ preventScroll: true })
  }, [open])

  // Cleanup on unmount
  useEffect(() => {
    return () => abortControllerRef.current?.abort()
  }, [])

  const send = async (text, { isRetry = false } = {}) => {
    const trimmed = String(text || '').trim()
    if (!trimmed || inFlightRef.current || isThinking) return
    if (cooldownSeconds > 0 || (retryUntil && retryUntil > Date.now())) return

    if (!token) {
      setErrorInfo({
        kind: 'auth',
        message: 'Please sign in to chat with ResumeCopilot.',
        retryable: false,
      })
      return
    }

    inFlightRef.current = true
    const reqId = ++requestIdRef.current
    const controller = new AbortController()
    abortControllerRef.current = controller

    const chatMessages = buildChatPayloadMessages(messages, isRetry ? '' : trimmed, 20)
    if (!isRetry) {
      const userMsg = { id: 'u_' + Date.now(), role: 'user', text: trimmed, timestamp: Date.now() }
      setMessages((m) => [...m, userMsg])
      setInput('')
    }

    setIsThinking(true)
    setErrorInfo(null)
    setLastFailedText('')

    try {
      const storedDraft = readJSON(STORAGE_KEYS.resumeDraftWorkspace, null)
      const resumeDraft = storedDraft?.data || storedDraft || readJSON(STORAGE_KEYS.resume, {})
      const resumeContext = buildAiProfileContext(resumeDraft, user)

      const data = await apiAIChat(chatMessages, resumeContext, {
        signal: controller.signal,
      })
      if (requestIdRef.current !== reqId) return
      if (data?.aiUsage) {
        setQuotaInfo((prev) => ({ ...prev, usage: data.aiUsage, available: true, error: '' }))
      }
      const reply = typeof data?.message === 'string' && data.message.trim() ? data.message.trim() : ''
      if (!reply) {
        setErrorInfo({
          kind: 'error',
          message: 'AI returned an empty response. Please retry.',
          retryable: true,
        })
        setLastFailedText(trimmed)
        return
      }
      setMessages((m) => [...m, { id: 'a_' + Date.now(), role: 'assistant', text: reply, timestamp: Date.now() }])
    } catch (err) {
      if (err?.name === 'AbortError' || requestIdRef.current !== reqId) return
      const formatted = formatAIErrorState(err, 'Failed to connect to AI service. No usage was deducted.')
      setErrorInfo(formatted)
      setLastFailedText(trimmed)
      if (formatted.kind === 'rate_limit' && formatted.retryAfterSeconds > 0) {
        setRetryUntil(Date.now() + formatted.retryAfterSeconds * 1000)
      }
    } finally {
      if (requestIdRef.current === reqId) {
        inFlightRef.current = false
        abortControllerRef.current = null
        setIsThinking(false)
      }
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    send(input)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send(input)
    }
  }

  const copyMessage = async (id, text) => {
    try {
      await navigator.clipboard?.writeText(text)
      setCopiedId(id)
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000)
    } catch {
      // Clipboard blocked or unavailable
    }
  }

  const clearConversation = () => {
    requestIdRef.current += 1
    abortControllerRef.current?.abort()
    abortControllerRef.current = null
    inFlightRef.current = false
    setIsThinking(false)
    setErrorInfo(null)
    setRetryUntil(0)
    setCooldownSeconds(0)
    setLastFailedText('')
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        text: 'Conversation cleared. How can I help you with your resume or career goals?',
        timestamp: Date.now(),
      },
    ])
  }

  const retryLastMessage = () => {
    if (lastFailedText) {
      send(lastFailedText, { isRetry: true })
      return
    }
    const lastUserMessage = messages.filter((m) => m.role === 'user').pop()
    if (lastUserMessage) send(lastUserMessage.text, { isRetry: true })
  }

  const runDeterministicAudit = async () => {
    if (inFlightRef.current || isThinking) return
    if (!token) {
      setErrorInfo({ kind: 'auth', message: 'Please sign in to run a resume audit.', retryable: false })
      return
    }
    inFlightRef.current = true
    setIsThinking(true)
    setErrorInfo(null)
    try {
      const storedDraft = readJSON(STORAGE_KEYS.resumeDraftWorkspace, null)
      const resumeDraft = storedDraft?.data || storedDraft || readJSON(STORAGE_KEYS.resume, {})
      const res = await apiAIDiagnostic(resumeDraft, resumeDraft?.meta?.targetJobDescription || '')
      const report = res?.report || res?.diagnostic
      if (!report) throw new Error('No diagnostic data returned.')
      const topSteps = (report.suggestions || []).slice(0, 3).map((s, i) => `${i + 1}. ${s.title || s}: ${s.action || ''}`).join('\n')
      const summaryLines = [
        `Deterministic Resume Audit (Zero-Cost Mode — no LLM used):`,
        `• ATS Readiness: ${report.atsScore}% (${report.grade}) — Structure ${report.structureScore}%, Readability ${report.readabilityScore}%`,
        report.missingInformation?.length
          ? `• Missing fields: ${report.missingInformation.slice(0, 4).map((m) => m.message).join('; ')}`
          : '• Core contact & sections are present.',
        topSteps ? `\nTop improvements:\n${topSteps}` : '',
      ].filter(Boolean).join('\n')
      setMessages((m) => [...m, { id: 'a_' + Date.now(), role: 'assistant', text: summaryLines, timestamp: Date.now() }])
    } catch (err) {
      setErrorInfo(formatAIErrorState(err, 'Unable to run deterministic resume audit.'))
    } finally {
      inFlightRef.current = false
      setIsThinking(false)
    }
  }

  const dialogContent = (
    <>
      {/* Distinct Spruce Verdigris Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3.5 bg-[var(--copilot)] text-[var(--copilot-foreground)] flex-shrink-0 border-b border-white/15">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 text-white flex items-center justify-center shrink-0">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-base font-normal tracking-tight text-white leading-tight truncate">
              ResumeCopilot
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-wide text-teal-100/90 mt-0.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shrink-0" aria-hidden="true" />
              <span className="truncate">AI Writing &amp; ATS Advisor</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={clearConversation}
            title="Clear conversation"
            aria-label="Clear conversation"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close chat"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {token && (
        <div className="px-4 py-2 border-b border-[var(--copilot-border)] bg-[var(--copilot-surface)] flex items-center justify-between gap-2">
          <AIQuotaBadge
            usage={quotaInfo.usage}
            available={quotaInfo.available}
            loading={quotaInfo.loading}
            error={quotaInfo.error}
            onRefresh={fetchQuota}
            compact
          />
        </div>
      )}

      {token && quotaInfo.available === false && (
        <div className="px-4 py-2.5 border-b border-amber-500/25 bg-amber-500/10 text-[11px] text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2">
          <span className="leading-snug">
            <strong>Conversational AI chat requires an LLM key.</strong> Run a free deterministic audit instead:
          </span>
          <button
            type="button"
            onClick={runDeterministicAudit}
            disabled={isThinking}
            className="shrink-0 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 px-2.5 py-1 font-bold transition disabled:opacity-50"
          >
            Audit Resume
          </button>
        </div>
      )}

      {/* Tinted Archival Copilot Feed */}
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto overscroll-contain px-3.5 sm:px-4 py-4 space-y-3.5 bg-[var(--copilot-surface)]"
      >
        {messages.map((m) => {
          const isUser = m.role === 'user'
          return (
            <div key={m.id} className={isUser ? 'flex justify-end' : 'flex justify-start items-end gap-1.5'}>
              {!isUser ? (
                <div className="group max-w-[90%] space-y-1">
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--copilot-text)]">
                      Copilot
                    </span>
                    {m.id !== 'welcome' && (
                      <button
                        type="button"
                        onClick={() => copyMessage(m.id, m.text)}
                        aria-label={copiedId === m.id ? 'Copied response' : 'Copy response'}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] text-muted hover:text-[var(--copilot-text)] hover:bg-[var(--copilot-tint)] transition-colors cursor-pointer"
                        title={copiedId === m.id ? 'Copied!' : 'Copy'}
                      >
                        {copiedId === m.id ? (
                          <>
                            <Check className="h-3 w-3" aria-hidden="true" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" aria-hidden="true" /> Copy
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <div
                    className="rounded-2xl rounded-tl-sm border border-[var(--copilot-border)] border-l-2 border-l-[var(--copilot)] bg-card px-3.5 py-2.5 text-sm text-foreground leading-relaxed shadow-card break-words"
                    style={{ whiteSpace: 'pre-wrap' }}
                  >
                    {m.text}
                  </div>
                </div>
              ) : (
                <div
                  className="max-w-[85%] rounded-2xl rounded-tr-sm px-3.5 py-2.5 bg-[var(--copilot)] text-[var(--copilot-foreground)] font-medium text-sm leading-relaxed shadow-sm break-words"
                  style={{ whiteSpace: 'pre-wrap' }}
                >
                  {m.text}
                </div>
              )}
            </div>
          )
        })}

        {isThinking && (
          <div className="flex justify-start">
            <div className="max-w-[85%] rounded-2xl rounded-tl-sm px-3.5 py-2.5 bg-card border border-[var(--copilot-border)] border-l-2 border-l-[var(--copilot)] text-sm text-[var(--copilot-text)] flex items-center gap-2 shadow-card">
              <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
              <span className="font-mono text-xs">Drafting feedback…</span>
            </div>
          </div>
        )}

        {errorInfo && (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-2 px-3 py-2.5 rounded-xl bg-error/10 border border-error/25 text-error text-xs"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="flex-1 min-w-[180px] break-words">{errorInfo.message}</span>
            {token && errorInfo.retryable && (
              <button
                type="button"
                onClick={retryLastMessage}
                disabled={isThinking || cooldownSeconds > 0}
                className="inline-flex items-center gap-1 px-2 py-1 bg-error/15 hover:bg-error/25 disabled:opacity-50 rounded-md font-medium shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                {cooldownSeconds > 0 ? `Retry in ${cooldownSeconds}s` : 'Retry'}
              </button>
            )}
          </div>
        )}
      </div>

      {messages.length <= 1 && !isThinking && (
        <div className="px-3.5 sm:px-4 py-2.5 border-t border-[var(--copilot-border)] bg-[var(--copilot-surface)] flex-shrink-0">
          <div className="font-mono text-[10px] uppercase tracking-wider text-muted mb-1.5">
            Suggested prompts
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_ACTIONS.map((p, i) => (
              <button
                key={i}
                type="button"
                disabled={isThinking || cooldownSeconds > 0}
                onClick={() => send(p.text)}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[var(--copilot-border)] bg-card px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-[var(--copilot)] hover:bg-[var(--copilot-tint)] hover:text-[var(--copilot-text)] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
              >
                <Sparkles className="h-3 w-3 text-[var(--copilot-text)] shrink-0" aria-hidden="true" />
                <span>{p.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="p-3 sm:px-4 sm:py-3 border-t border-border bg-card flex-shrink-0">
        <div className="flex items-end gap-2 rounded-xl border border-input bg-surface px-2.5 py-1.5 transition-[border-color,box-shadow] focus-within:border-[var(--copilot)] focus-within:ring-2 focus-within:ring-[var(--copilot-border)]">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onFocus={() => {
              lastInputFocusAtRef.current = Date.now()
            }}
            onKeyDown={handleKeyDown}
            rows={1}
            aria-label="Ask AI assistant"
            placeholder={cooldownSeconds > 0 ? `Rate limited — wait ${cooldownSeconds}s` : 'Ask about bullets, ATS score, or roles'}
            disabled={isThinking}
            className="flex-1 min-h-[38px] max-h-28 resize-none bg-transparent px-1.5 py-2 text-base sm:text-sm text-foreground placeholder:text-muted outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={isThinking || cooldownSeconds > 0 || !input.trim()}
            aria-label="Send message"
            className="h-9 w-9 sm:w-auto sm:px-3.5 rounded-lg bg-[var(--copilot)] font-medium text-xs text-[var(--copilot-foreground)] transition-colors hover:bg-[var(--copilot-hover)] disabled:opacity-45 flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            {isThinking ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <>
                <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Send</span>
              </>
            )}
          </button>
        </div>
      </form>
    </>
  )

  const dialogClassName =
    'fixed inset-x-3 bottom-20 sm:inset-x-auto sm:bottom-24 sm:right-6 sm:w-[410px] h-[min(590px,calc(100dvh-6.5rem))] rounded-2xl border border-[var(--copilot-border)] bg-card shadow-elevation-4 overflow-hidden flex flex-col'

  return (
    <div ref={rootRef} className="chat-bot-floating fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[999] print-hide">
      {canMotion ? (
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18, ease: EDITORIAL_EASE }}
              role="dialog"
              aria-label="Resume Pro AI Assistant"
              className={dialogClassName}
            >
              {dialogContent}
            </motion.div>
          )}
        </AnimatePresence>
      ) : (
        open && (
          <div role="dialog" aria-label="Resume Pro AI Assistant" className={dialogClassName}>
            {dialogContent}
          </div>
        )
      )}

      <button
        ref={toggleBtnRef}
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={open ? 'Close AI assistant' : 'Open AI assistant'}
        className={`relative h-12 rounded-full bg-[var(--copilot)] text-[var(--copilot-foreground)] border border-white/15 shadow-card-hover hover:bg-[var(--copilot-hover)] transition-[background-color,transform] duration-150 active:scale-[0.97] flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--copilot)] focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
          open ? 'w-12' : 'w-12 sm:w-auto sm:px-4'
        }`}
      >
        {open ? (
          <X className="w-5 h-5" aria-hidden="true" />
        ) : (
          <>
            <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline text-xs font-medium tracking-wide">Copilot</span>
          </>
        )}
      </button>
    </div>
  )
})

export default ChatBotAIAssistant
