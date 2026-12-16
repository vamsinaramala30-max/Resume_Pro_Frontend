import { useEffect, useRef, useState, memo, useCallback } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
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

const DEFAULT_WELCOME = {
  id: 'welcome',
  role: 'assistant',
  text: "ResumeCopilot reads your active resume draft and profile to help with impact bullets, ATS keyword fit, and career prep.\n\nAsk a question or pick a quick action below.",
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
  const prevUserIdRef = useRef(user?.id || null)

  // Clear in-memory chat history & quota state on logout or user switch
  useEffect(() => {
    const curUserId = user?.id || null
    if (prevUserIdRef.current && prevUserIdRef.current !== curUserId) {
      abortControllerRef.current?.abort()
      setMessages([DEFAULT_WELCOME])
      setQuotaInfo({ usage: null, available: null, loading: false, error: '' })
      setError(null)
      setLastFailedText('')
    }
    prevUserIdRef.current = curUserId
  }, [user?.id])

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
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            role="dialog"
            aria-label="Resume Pro AI Assistant"
            className="fixed inset-x-3 bottom-20 sm:inset-x-auto sm:bottom-24 sm:right-6 sm:w-[400px] h-[min(570px,calc(100dvh-6.5rem))] rounded-2xl border border-border bg-card shadow-card-hover overflow-hidden flex flex-col"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg border border-primary/25 bg-primary/10 text-primary-text flex items-center justify-center">
                  <Bot className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-sm font-medium text-foreground">ResumeCopilot</div>
                  <div className="text-xs text-muted">Resume &amp; career assistant</div>
                </div>
              </div>
              <div className="flex gap-1">
                <button
                  onClick={clearConversation}
                  title="Clear conversation"
                  className="p-2 rounded-lg text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setOpen(false)}
                  aria-label="Close chat"
                  className="p-2 rounded-lg text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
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
                        ? 'max-w-[85%] rounded-xl px-3.5 py-2 bg-primary text-primary-foreground font-medium text-sm'
                        : 'max-w-[85%] rounded-xl px-3.5 py-2 bg-surface border border-border text-foreground text-sm'
                    }
                    style={{ whiteSpace: 'pre-wrap' }}
                  >
                    {m.text}
                  </div>
                </div>
              ))}

              {isThinking && (
                <div className="flex justify-start">
                  <div className="max-w-[85%] rounded-xl px-3.5 py-2 bg-surface border border-border text-sm text-muted flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Reviewing your profile</span>
                  </div>
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-error/10 border border-error/25 text-error text-xs">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span className="flex-1">{error}</span>
                  {token && (
                    <button
                      onClick={retryLastMessage}
                      className="inline-flex items-center gap-1 px-2 py-1 bg-error/15 hover:bg-error/25 rounded font-medium shrink-0"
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
                  placeholder="Ask about your resume, ATS, or role"
                  disabled={isThinking}
                  className="flex-1 min-h-[44px] resize-none rounded-xl border border-border bg-surface px-3.5 py-2.5 text-base sm:text-sm text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={isThinking || !input.trim()}
                  aria-label="Send message"
                  className="h-11 px-4 rounded-xl bg-primary font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50 flex items-center justify-center min-w-[44px]"
                >
                  {isThinking ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        ref={toggleBtnRef}
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={open ? 'Close AI assistant' : 'Open AI assistant'}
        className="relative w-12 h-12 rounded-full bg-primary text-primary-foreground shadow-card-hover hover:bg-primary-hover transition-colors flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        {open ? <X className="w-5 h-5" aria-hidden="true" /> : <Bot className="w-5 h-5" aria-hidden="true" />}
      </button>
    </div>
  )
})

export default ChatBotAIAssistant
