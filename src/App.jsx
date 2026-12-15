import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { BrowserRouter as Router, Routes, Route, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { cn } from './components/ui/Button'

import Footer from './components/Footer.jsx'
import AuthGuard from './components/AuthGuard.jsx'
import PremiumRoute from './components/PremiumRoute.jsx'
import ToastLayer from './components/ToastLayer.jsx'
import { ErrorBoundary } from './components/ErrorBoundary.jsx'
import NotFound from './pages/NotFound.jsx'
import GlobalHeader from './components/GlobalHeader.jsx'

import { readJSON, STORAGE_KEYS } from './lib/storage.js'
import { setAuthSession, clearAuthSession, clearSessionArtifacts, useAuth } from './lib/authStore.js'
import { ThemeProvider, useTheme } from './lib/themeStore.jsx'
import { apiMe, apiLogout } from './lib/api.js'

import './index.css'

const routerFuture = {
  v7_startTransition: true,
  v7_relativeSplatPath: true,
}

const Auth = lazy(() => import('./pages/Auth.jsx'))
const OtpVerify = lazy(() => import('./pages/OtpVerify.jsx'))
const SelectPlan = lazy(() => import('./pages/SelectPlan.jsx'))
const Home = lazy(() => import('./pages/Home.jsx'))
const About = lazy(() => import('./pages/About.jsx'))
const Contact = lazy(() => import('./pages/Contact.jsx'))
const BlogIndex = lazy(() => import('./pages/blog/BlogIndex.jsx'))
const BlogPost = lazy(() => import('./pages/BlogPost.jsx'))
const Careers = lazy(() => import('./pages/Careers.jsx'))
const Plans = lazy(() => import('./pages/Plans.jsx'))
const Templates = lazy(() => import('./pages/Templates.jsx'))
const Profile = lazy(() => import('./pages/Profile.jsx'))
const Settings = lazy(() => import('./pages/Settings.jsx'))
const HelpCenter = lazy(() => import('./pages/HelpCenter.jsx'))
const Documentation = lazy(() => import('./pages/Documentation.jsx'))
const FAQ = lazy(() => import('./pages/FAQ.jsx'))
const PrivacyPolicy = lazy(() => import('./pages/policies/PrivacyPolicy.jsx'))
const TermsOfService = lazy(() => import('./pages/policies/TermsOfService.jsx'))
const CookiePolicy = lazy(() => import('./pages/policies/CookiePolicy.jsx'))
const RefundPolicy = lazy(() => import('./pages/policies/RefundPolicy.jsx'))
const SecurityPolicy = lazy(() => import('./pages/policies/SecurityPolicy.jsx'))
const PremiumDashboard = lazy(() => import('./pages/premium/PremiumDashboard.jsx'))
const MyResumes = lazy(() => import('./pages/MyResumes.jsx'))
const WorkspaceBuilder = lazy(() => import('./pages/WorkspaceBuilder.jsx'))
const PublicResume = lazy(() => import('./pages/PublicResume.jsx'))
const ChatBotAIAssistant = lazy(() => import('./components/ai/ChatBotAIAssistant.jsx'))
const CareerDashboard = lazy(() => import('./pages/career/CareerDashboard.jsx'))
const CareerDocuments = lazy(() => import('./pages/career/CareerDocuments.jsx'))
const JobTracker = lazy(() => import('./pages/career/JobTracker.jsx'))
const InterviewManager = lazy(() => import('./pages/career/InterviewManager.jsx'))
const JobAssistance = lazy(() => import('./pages/career/JobAssistance.jsx'))
const CareerProfile = lazy(() => import('./pages/career/CareerProfile.jsx'))

function AppShell() {
  const location = useLocation()
  const navigate = useNavigate()
  const { auth } = useAuth()
  const { resolvedTheme, toggleTheme } = useTheme()

  const [toasts, setToasts] = useState([])
  const [authLoading, setAuthLoading] = useState(true)

  const showToast = useMemo(
    () => (type, title, message) => {
      window.dispatchEvent(
        new CustomEvent('royal-toast', {
          detail: { type, title, message },
        })
      )
    },
    []
  )

  useEffect(() => {
    let active = true
    async function verifyAuth() {
      const stored = readJSON(STORAGE_KEYS.auth, null)
      if (!stored?.token) {
        if (active) setAuthLoading(false)
        return
      }

      try {
        const response = await apiMe(stored.token)
        if (!active) return
        if (response?.user) {
          const latest = readJSON(STORAGE_KEYS.auth, stored)
          setAuthSession({ ...latest, user: response.user })
        } else {
          clearAuthSession()
        }
      } catch (err) {
        if (!active) return
        if (err?.status === 401 || err?.status === 403) {
          clearAuthSession()
        }
      } finally {
        if (active) setAuthLoading(false)
      }
    }

    verifyAuth()
    return () => { active = false }
  }, [])

  useEffect(() => {
    const handleToast = (event) => {
      const id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`
      const toast = { id, ...event.detail }
      setToasts((prev) => [toast, ...prev])
      window.setTimeout(() => {
        setToasts((prevState) => prevState.filter((item) => item.id !== id))
      }, 5000)
    }

    window.addEventListener('royal-toast', handleToast)
    return () => window.removeEventListener('royal-toast', handleToast)
  }, [])

  const onLogout = async () => {
    try {
      await apiLogout()
    } catch {
      // ignore
    }
    clearSessionArtifacts()
    sessionStorage.clear()
    showToast('success', 'Logged out', 'You have been signed out.')
    navigate('/auth', { replace: true })
  }

  const isAuthRoute = location.pathname === '/auth'

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-muted">Loading workspace...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-hidden bg-background text-foreground">
      <div className="relative z-10 flex flex-col min-h-screen">
        {!isAuthRoute ? (
          <GlobalHeader user={auth?.user} onLogout={onLogout} theme={resolvedTheme} toggleTheme={toggleTheme} />
        ) : null}

        <main className={cn('relative flex-1 layout-container', isAuthRoute ? 'py-0' : 'pt-24 pb-10')}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className={cn('relative w-full', isAuthRoute && 'flex-1 flex flex-col')}
            >
              <Suspense
                fallback={
                  <div className="min-h-[60vh] flex items-center justify-center text-muted">
                    Loading page...
                  </div>
                }
              >
                <ErrorBoundary>
                  <Routes location={location}>
                    <Route path="/" element={<Home user={auth?.user} />} />
                    <Route path="/verify" element={<OtpVerify />} />

                    <Route
                      path="/auth"
                      element={
                        <Auth
                          onAuthed={(session) => {
                            setAuthSession(session)
                            showToast('success', 'Welcome', 'You are signed in.')
                            const target = location.state?.from || '/resumes'
                            navigate(target, { replace: true })
                          }}
                        />
                      }
                    />

                    <Route
                      path="/select"
                      element={
                        <AuthGuard>
                          <SelectPlan />
                        </AuthGuard>
                      }
                    />

                    {/* Unified Workspace Builder */}
                    <Route path="/builder" element={<WorkspaceBuilder />} />
                    <Route
                      path="/builder/:id"
                      element={
                        <AuthGuard>
                          <WorkspaceBuilder />
                        </AuthGuard>
                      }
                    />
                    <Route path="/resume-builder" element={<WorkspaceBuilder />} />

                    {/* Backward-compatible builder route aliases */}
                    <Route path="/normal" element={<AuthGuard><WorkspaceBuilder defaultTemplate="ats" /></AuthGuard>} />
                    <Route path="/normal/preview" element={<AuthGuard><WorkspaceBuilder initialTab="preview" defaultTemplate="ats" /></AuthGuard>} />
                    <Route path="/normal/download" element={<AuthGuard><WorkspaceBuilder initialTab="preview" defaultTemplate="ats" /></AuthGuard>} />

                    <Route path="/premium" element={<PremiumRoute><WorkspaceBuilder defaultTemplate="royal" /></PremiumRoute>} />
                    <Route path="/premium/dashboard" element={<PremiumRoute><PremiumDashboard /></PremiumRoute>} />
                    <Route path="/premium/preview" element={<PremiumRoute><WorkspaceBuilder initialTab="preview" defaultTemplate="royal" /></PremiumRoute>} />
                    <Route path="/premium/download" element={<PremiumRoute><WorkspaceBuilder initialTab="preview" defaultTemplate="royal" /></PremiumRoute>} />

                    <Route
                      path="/resumes"
                      element={
                        <AuthGuard>
                          <MyResumes />
                        </AuthGuard>
                      }
                    />

                    {/* Phase 5 Career Workspace */}
                    <Route path="/career" element={<AuthGuard><CareerDashboard /></AuthGuard>} />
                    <Route path="/career/documents" element={<AuthGuard><CareerDocuments /></AuthGuard>} />
                    <Route path="/career/jobs" element={<AuthGuard><JobTracker /></AuthGuard>} />
                    <Route path="/career/interviews" element={<AuthGuard><InterviewManager /></AuthGuard>} />
                    <Route path="/career/assistant" element={<AuthGuard><JobAssistance /></AuthGuard>} />
                    <Route path="/career/profile" element={<AuthGuard><CareerProfile /></AuthGuard>} />

                    {/* Public routes */}
                    <Route path="/r/:slug" element={<PublicResume />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/contact" element={<Contact />} />
                    <Route path="/blog" element={<BlogIndex />} />
                    <Route path="/blog/:slug" element={<BlogPost />} />
                    <Route path="/careers" element={<Careers />} />
                    <Route path="/plans" element={<Plans />} />
                    <Route path="/pricing" element={<Plans />} />
                    <Route path="/templates" element={<Templates />} />
                    <Route path="/help-center" element={<HelpCenter />} />
                    <Route path="/help" element={<HelpCenter />} />
                    <Route path="/documentation" element={<Documentation />} />
                    <Route path="/faq" element={<FAQ />} />

                    {/* Policies */}
                    <Route path="/privacy" element={<PrivacyPolicy />} />
                    <Route path="/terms" element={<TermsOfService />} />
                    <Route path="/cookie" element={<CookiePolicy />} />
                    <Route path="/refund" element={<RefundPolicy />} />
                    <Route path="/security" element={<SecurityPolicy />} />

                    {/* Account pages */}
                    <Route path="/profile" element={<AuthGuard><Profile /></AuthGuard>} />
                    <Route path="/settings" element={<AuthGuard><Settings /></AuthGuard>} />

                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </ErrorBoundary>
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </main>

        {!isAuthRoute ? <Footer /> : null}
      </div>

      <ToastLayer toasts={toasts} onRemove={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />

      {!isAuthRoute ? <ChatBotAIAssistant /> : null}
    </div>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <Router future={routerFuture}>
        <AppShell />
      </Router>
    </ThemeProvider>
  )
}
