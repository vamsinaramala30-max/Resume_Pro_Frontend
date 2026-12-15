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
import { apiAIChat } from '../../lib/api.js'
import { readJSON, STORAGE_KEYS } from '../../lib/storage.js'
import { useAuth } from '../../lib/authStore.js'
import { buildAiProfileContext, buildChatPayloadMessages } from '../../lib/ai/tailorHelpers.js'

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
  const [error, setError] = useState(null)
  const [lastFailedText, setLastFailedText] = useState('')
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  const headerTitle = useMemo(() => 'ResumeCopilot AI', [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const sendMessage = async (userContent, { isRetry = false } = {}) => {
    const messageText = String(userContent || '').trim()
    if (!messageText || busy) return
    if (!token) {
      setError('Please sign in to use ResumeCopilot AI.')
      return
    }

    setError(null)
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

      const response = await apiAIChat(chatMessages, resumeContext)
      if (response?.message) {
        setMessages((prev) => [...prev, { id: 'a_' + Date.now(), role: 'assistant', text: response.message }])
      } else {
        setError('AI returned an empty response. Please retry.')
        setLastFailedText(messageText)
      }
    } catch (err) {
      setError(err?.message || 'Failed to connect to AI service.')
      setLastFailedText(messageText)
    } finally {
      setBusy(false)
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

  return (
    <motion.div
      className="fixed inset-0 z-[2000] flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <motion.div
        className="relative w-full max-w-2xl rounded-3xl border border-white/15 bg-black/80 backdrop-blur-2xl shadow-2xl overflow-hidden flex flex-col"
        style={{ height: '650px' }}
        initial={{ y: 14, scale: 0.98 }}
        animate={{ y: 0, scale: 1 }}
        transition={{ duration: 0.2 }}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/20">
              <Sparkles className="w-5 h-5 text-slate-900" />
            </div>
            <div>
              <div className="font-black text-lg text-white">{headerTitle}</div>
              <div className="text-xs text-slate-400">Context-aware career &amp; resume assistant</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-2xl bg-white/5 border border-white/10 hover:border-amber-400/50 transition flex items-center justify-center text-slate-400 hover:text-white"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 custom-scrollbar">
          {messages.map((m) => (
            <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
              <div
                className={
                  m.role === 'user'
                    ? 'max-w-[85%] rounded-2xl px-4 py-3 bg-gradient-to-r from-amber-500 to-amber-400 text-slate-900 font-semibold'
                    : 'max-w-[85%] rounded-2xl px-4 py-3 bg-white/5 border border-white/10 text-slate-100'
                }
              >
                <div className="text-sm leading-relaxed whitespace-pre-wrap">{m.text}</div>
              </div>
            </div>
          ))}

          {busy && (
            <div className="flex justify-start">
              <div className="max-w-[85%] rounded-2xl px-4 py-3 bg-white/5 border border-white/10">
                <div className="flex items-center gap-2 text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-sm">Thinking...</span>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="flex justify-center">
              <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400">
                <AlertCircle className="w-4 h-4" />
                <span className="text-sm">{error}</span>
                {lastFailedText && (
                  <button
                    onClick={handleRetry}
                    className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 bg-red-500/20 hover:bg-red-500/30 rounded text-xs font-bold transition"
                    aria-label="Retry"
                  >
                    <RefreshCw className="w-3 h-3" /> Retry
                  </button>
                )}
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {messages.length <= 1 && !busy && (
          <div className="px-5 pb-2 flex-shrink-0">
            <div className="text-xs text-slate-500 mb-2 font-medium">Quick Actions</div>
            <div className="flex flex-wrap gap-2">
              {QUICK_ACTIONS.slice(0, 4).map((action) => (
                <button
                  key={action.id}
                  onClick={() => sendMessage(action.prompt)}
                  disabled={busy}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10 hover:border-amber-400/30 transition disabled:opacity-50"
                >
                  <action.icon className="w-3 h-3 text-amber-400" />
                  {action.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="px-5 py-4 border-t border-white/10 flex-shrink-0">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask me anything about your resume or career..."
              disabled={busy}
              className="flex-1 px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-amber-400/50 transition disabled:opacity-50"
            />
            <motion.button
              type="submit"
              disabled={busy || !input.trim()}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-400 text-slate-900 font-bold disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center min-w-[80px]"
            >
              {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
            </motion.button>
          </form>
        </div>
      </motion.div>
    </motion.div>
  )
}
