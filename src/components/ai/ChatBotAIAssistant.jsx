import { useEffect, useRef, useState, memo, useCallback } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Sparkles,
  X,
  Send,
  Trash2,
  Copy,
  Check,
  RefreshCw,
  Loader2,
  Bot,
  AlertCircle,
} from 'lucide-react'

import { apiAIChat, apiAIUsage } from '../../lib/api.js'
import { readJSON, STORAGE_KEYS } from '../../lib/storage.js'
import { useAuth } from '../../lib/authStore.js'
import { buildAiProfileContext, buildChatPayloadMessages } from '../../lib/ai/tailorHelpers.js'
import AIQuotaBadge from './AIQuotaBadge.jsx'

const STORAGE_KEY = 'resumepro_ai_chat_v1'

const QUICK_ACTIONS = [
  { text: 'Review my current resume profile and tell me the top 3 improvements and why each matters.', label: 'Review Profile' },
  { text: 'What ATS keywords should I add based on my current skills and target role?', label: 'ATS Keywords' },
  { text: 'Help me strengthen my experience bullets without inventing metrics.', label: 'Strengthen Bullets' },
  { text: 'Suggest next career steps or projects based on my background.', label: 'Career Advice' },
]

const buttonVariants = {
  hover: { scale: 1.1 },
  tap: { scale: 0.95 },
}

const pulseVariants = {
  pulse: {
    boxShadow: [
      '0 0 0 0 rgba(251, 191, 36, 0.4)',
      '0 0 0 15px rgba(251, 191, 36, 0)',
      '0 0 0 30px rgba(251, 191, 36, 0)',
    ],
    transition: {
      duration: 2,
      repeat: Infinity,
      ease: 'easeOut',
    },
  },
}

const DEFAULT_WELCOME = {
  id: 'welcome',
  role: 'assistant',
  text: "Hi! I'm ResumeCopilot, your AI career and resume assistant.\n\nI read your active resume draft and profile to give tailored guidance on:\n• Resume impact & clarity\n• ATS optimization & keyword strategy\n• Career positioning & interview prep\n• Explaining why each improvement helps\n\nAsk a question or pick a quick action below!",
  timestamp: Date.now(),
}

const ChatBotAIAssistant = memo(function ChatBotAIAssistant() {
  const { user, token } = useAuth()
  const abortControllerRef = useRef(null)
  const listRef = useRef(null)
  const inputRef = useRef(null)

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
  const [error, setError] = useState(null)
  const [lastFailedText, setLastFailedText] = useState('')
  const [copiedId, setCopiedId] = useState(null)
  const [quotaInfo, setQuotaInfo] = useState({ usage: null, available: null, loading: false, error: '' })
  const toggleBtnRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        toggleBtnRef.current?.focus?.()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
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
    if (open) inputRef.current?.focus()
  }, [open])

  // Escape key handler
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && open) setOpen(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open])

  // Cleanup on unmount
  useEffect(() => {
    return () => abortControllerRef.current?.abort()
  }, [])

  const send = async (text, { isRetry = false } = {}) => {
    const trimmed = String(text || '').trim()
    if (!trimmed || isThinking) return

    if (!token) {
      setError('Please sign in to chat with ResumeCopilot.')
      return
    }

    if (abortControllerRef.current) abortControllerRef.current.abort()
    abortControllerRef.current = new AbortController()

    const chatMessages = buildChatPayloadMessages(messages, isRetry ? '' : trimmed, 20)
    if (!isRetry) {
      const userMsg = { id: 'u_' + Date.now(), role: 'user', text: trimmed, timestamp: Date.now() }
      setMessages((m) => [...m, userMsg])
      setInput('')
    }

    setIsThinking(true)
    setError(null)
    setLastFailedText('')

    try {
      const storedDraft = readJSON(STORAGE_KEYS.resumeDraftWorkspace, null)
      const resumeDraft = storedDraft?.data || storedDraft || readJSON(STORAGE_KEYS.resume, {})
      const resumeContext = buildAiProfileContext(resumeDraft, user)

      const data = await apiAIChat(chatMessages, resumeContext, {
        signal: abortControllerRef.current.signal,
      })
      if (data?.aiUsage) {
        setQuotaInfo((prev) => ({ ...prev, usage: data.aiUsage, available: true, error: '' }))
      }
      const reply = data?.message || 'No response received.'
      setMessages((m) => [...m, { id: 'a_' + Date.now(), role: 'assistant', text: reply, timestamp: Date.now() }])
    } catch (err) {
      if (err?.name === 'AbortError') return
      const userMessage = err?.message || 'Failed to connect to AI service. No usage was deducted.'
      setError(userMessage)
      setLastFailedText(trimmed)
    } finally {
      setIsThinking(false)
      abortControllerRef.current = null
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
    setError(null)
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

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[999] print-hide">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-label="Resume Pro AI Assistant"
            className="fixed inset-x-3 bottom-20 sm:inset-x-auto sm:bottom-24 sm:right-6 sm:w-[400px] h-[min(570px,calc(100dvh-6.5rem))] rounded-3xl border border-border bg-card shadow-card-hover overflow-hidden flex flex-col"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center">
                  <Sparkles className="h-4 w-4 text-slate-900" />
                </div>
                <div>
                  <div className="text-sm font-bold text-foreground">ResumeCopilot</div>
                  <div className="text-xs text-muted-foreground">AI Career &amp; Resume Coach</div>
                </div>
              </div>
              <div className="flex gap-1">
                <button
                  onClick={clearConversation}
                  title="Clear conversation"
                  className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setOpen(false)}
                  aria-label="Close chat"
                  className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {token && (
              <div className="px-4 py-2 border-b border-border bg-surface-elevated/40 flex items-center justify-between gap-2">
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

            <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3 custom-scrollbar">
              {messages.map((m) => (
                <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                  {m.role === 'assistant' && m.id !== 'welcome' && (
                    <button
                      type="button"
                      onClick={() => copyMessage(m.id, m.text)}
                      aria-label={copiedId === m.id ? 'Copied response' : 'Copy response'}
                      className="self-end mb-1 mr-1 p-1.5 min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-hover transition"
                      title={copiedId === m.id ? 'Copied!' : 'Copy'}
                    >
                      {copiedId === m.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  )}
                  <div
                    className={
                      m.role === 'user'
                        ? 'max-w-[85%] rounded-2xl px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-400 text-slate-900 font-semibold text-sm'
                        : 'max-w-[85%] rounded-2xl px-4 py-2 bg-surface-elevated border border-border text-foreground text-sm'
                    }
                    style={{ whiteSpace: 'pre-wrap' }}
                  >
                    {m.text}
                  </div>
                </div>
              ))}

              {isThinking && (
                <div className="flex justify-start">
                  <div className="max-w-[85%] rounded-2xl px-4 py-2 bg-surface-elevated border border-border text-sm text-muted-foreground flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Analyzing your profile...</span>
                  </div>
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span className="flex-1">{error}</span>
                  {token && (
                    <button
                      onClick={retryLastMessage}
                      className="inline-flex items-center gap-1 px-2 py-1 bg-rose-500/20 hover:bg-rose-500/30 rounded font-bold shrink-0"
                    >
                      <RefreshCw className="h-3 w-3" /> Retry
                    </button>
                  )}
                </div>
              )}
            </div>

            {messages.length <= 1 && !isThinking && (
              <div className="px-4 pb-2 flex-shrink-0">
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_ACTIONS.map((p, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => send(p.text)}
                      className="rounded-xl border border-border bg-surface-elevated px-2.5 py-1.5 text-[11px] font-medium text-foreground transition hover:border-primary/30 hover:bg-surface-hover"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="px-4 py-3 border-t border-border flex-shrink-0">
              <div className="flex items-end gap-2">
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={1}
                  aria-label="Ask AI assistant"
                  placeholder="Ask about your resume, ATS, or career..."
                  disabled={isThinking}
                  className="flex-1 min-h-[44px] resize-none rounded-2xl border border-border bg-surface-elevated px-3.5 py-2.5 text-base sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={isThinking || !input.trim()}
                  aria-label="Send message"
                  className="h-11 px-4 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-400 font-semibold text-slate-900 transition hover:brightness-110 disabled:opacity-50 flex items-center justify-center min-w-[44px]"
                >
                  {isThinking ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        ref={toggleBtnRef}
        type="button"
        onClick={() => setOpen(!open)}
        whileHover={buttonVariants.hover}
        whileTap={buttonVariants.tap}
        aria-expanded={open}
        aria-label={open ? 'Close AI assistant' : 'Open AI assistant'}
        className="relative w-14 h-14 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 text-slate-900 shadow-xl shadow-amber-500/25 flex items-center justify-center"
      >
        <motion.div variants={pulseVariants} animate="pulse" className="absolute inset-0 rounded-full" />
        {open ? <X className="w-6 h-6" /> : <Bot className="w-6 h-6" />}
      </motion.button>
    </div>
  )
})

export default ChatBotAIAssistant
