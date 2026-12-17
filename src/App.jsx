import { Suspense, useEffect, useMemo, useState } from 'react'
import { BrowserRouter as Router, Routes, Route, useLocation, useNavigate } from 'react-router-dom'
import { MotionConfig, motion } from 'framer-motion'
import { cn } from './components/ui/Button'
import { lazyWithRetry } from './lib/lazyWithRetry.js'

import Footer from './components/Footer.jsx'
import AuthGuard from './components/AuthGuard.jsx'
import PremiumRoute from './components/PremiumRoute.jsx'
import ToastLayer from './components/ToastLayer.jsx'
import { ErrorBoundary } from './components/ErrorBoundary.jsx'
import NotFound from './pages/NotFound.jsx'
import GlobalHeader from './components/GlobalHeader.jsx'
import SkipNavigation from './components/ui/SkipNavigation.jsx'
import RouteLoading from './components/RouteLoading.jsx'

import { readJSON, STORAGE_KEYS } from './lib/storage.js'
import { setAuthSession, clearAuthSession, clearSessionArtifacts, useAuth } from './lib/authStore.js'
import { ThemeProvider, useTheme } from './lib/themeStore.jsx'
import { apiMe, apiLogout } from './lib/api.js'
import { apiGetAssessmentGate } from './lib/apiAssessment.js'

import './index.css'

const Auth = lazyWithRetry(() => import('./pages/Auth.jsx'))
const OtpVerify = lazyWithRetry(() => import('./pages/OtpVerify.jsx'))
const SelectPlan = lazyWithRetry(() => import('./pages/SelectPlan.jsx'))
const Home = lazyWithRetry(() => import('./pages/Home.jsx'))
const About = lazyWithRetry(() => import('./pages/About.jsx'))
const Contact = lazyWithRetry(() => import('./pages/Contact.jsx'))
const BlogIndex = lazyWithRetry(() => import('./pages/blog/BlogIndex.jsx'))
const BlogPost = lazyWithRetry(() => import('./pages/BlogPost.jsx'))
const Careers = lazyWithRetry(() => import('./pages/Careers.jsx'))
const Plans = lazyWithRetry(() => import('./pages/Plans.jsx'))
const Templates = lazyWithRetry(() => import('./pages/Templates.jsx'))
const Profile = lazyWithRetry(() => import('./pages/Profile.jsx'))
const Settings = lazyWithRetry(() => import('./pages/Settings.jsx'))
const HelpCenter = lazyWithRetry(() => import('./pages/HelpCenter.jsx'))
const Documentation = lazyWithRetry(() => import('./pages/Documentation.jsx'))
const FAQ = lazyWithRetry(() => import('./pages/FAQ.jsx'))
const PrivacyPolicy = lazyWithRetry(() => import('./pages/policies/PrivacyPolicy.jsx'))
const TermsOfService = lazyWithRetry(() => import('./pages/policies/TermsOfService.jsx'))
const CookiePolicy = lazyWithRetry(() => import('./pages/policies/CookiePolicy.jsx'))
const RefundPolicy = lazyWithRetry(() => import('./pages/policies/RefundPolicy.jsx'))
const SecurityPolicy = lazyWithRetry(() => import('./pages/policies/SecurityPolicy.jsx'))
const PremiumDashboard = lazyWithRetry(() => import('./pages/premium/PremiumDashboard.jsx'))
const MyResumes = lazyWithRetry(() => import('./pages/MyResumes.jsx'))
const WorkspaceBuilder = lazyWithRetry(() => import('./pages/WorkspaceBuilder.jsx'))
const PublicResume = lazyWithRetry(() => import('./pages/PublicResume.jsx'))
const ChatBotAIAssistant = lazyWithRetry(() => import('./components/ai/ChatBotAIAssistant.jsx'))
const CareerDashboard = lazyWithRetry(() => import('./pages/career/CareerDashboard.jsx'))
const CareerDocuments = lazyWithRetry(() => import('./pages/career/CareerDocuments.jsx'))
const JobTracker = lazyWithRetry(() => import('./pages/career/JobTracker.jsx'))
const InterviewManager = lazyWithRetry(() => import('./pages/career/InterviewManager.jsx'))
const JobAssistance = lazyWithRetry(() => import('./pages/career/JobAssistance.jsx'))
const CareerProfile = lazyWithRetry(() => import('./pages/career/CareerProfile.jsx'))
const Skills = lazyWithRetry(() => import('./pages/Skills.jsx'))
const CareerOnboarding = lazyWithRetry(() => import('./pages/assessments/CareerOnboarding.jsx'))
const AssessmentRunner = lazyWithRetry(() => import('./pages/assessments/AssessmentRunner.jsx'))
const AssessmentReport = lazyWithRetry(() => import('./pages/assessments/AssessmentReport.jsx'))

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

  const isExamRoute =
    location.pathname.startsWith('/skills/attempt/') ||
    location.pathname.startsWith('/skills/assess/')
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
    <div className="relative min-h-screen min-h-[100dvh] flex flex-col overflow-x-clip bg-background text-foreground">
      <SkipNavigation />
      <div className="relative z-10 flex flex-col min-h-screen">
        {!isAuthRoute ? (
          <GlobalHeader user={auth?.user} onLogout={onLogout} theme={resolvedTheme} toggleTheme={toggleTheme} />
        ) : null}

        <main
          id="main-content"
          tabIndex={-1}
          className={cn(
            'relative flex-1 outline-none',
            isAuthRoute ? 'w-full flex flex-col py-0' : 'layout-container pt-24 pb-10'
          )}
        >
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className={cn('relative w-full', isAuthRoute && 'flex-1 flex flex-col')}
          >
            <Suspense fallback={<RouteLoading />}>
              <ErrorBoundary>
                <Routes location={location}>
                    <Route path="/" element={<Home user={auth?.user} />} />
                    <Route path="/verify" element={<OtpVerify />} />

                    <Route
                      path="/auth"
                      element={
                        <Auth
                          onAuthed={async (session) => {
                            setAuthSession(session)
                            showToast('success', 'Welcome', 'You are signed in.')
                            if (location.state?.from) {
                              navigate(location.state.from, { replace: true })
                              return
                            }
                            try {
                              const gateRes = await apiGetAssessmentGate()
                              const gate = gateRes?.gate
                              if (
                                gate &&
                                !gate.onboardingCompleted &&
                                !gate.onboardingSkipped &&
                                gate.discoveryStatus === 'not_started'
                              ) {
                                navigate('/skills/onboarding', { replace: true })
                                return
                              }
                            } catch {
                              // Fallback to /resumes if gate endpoint is unavailable
                            }
                            navigate('/resumes', { replace: true })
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
                    <Route path="/skills" element={<AuthGuard><Skills /></AuthGuard>} />
                    <Route path="/skills/onboarding" element={<AuthGuard><CareerOnboarding /></AuthGuard>} />
                    <Route path="/skills/assess/:skillId" element={<AuthGuard><AssessmentRunner /></AuthGuard>} />
                    <Route path="/skills/attempt/:attemptId" element={<AuthGuard><AssessmentRunner /></AuthGuard>} />
                    <Route path="/skills/results/:attemptId" element={<AuthGuard><AssessmentReport /></AuthGuard>} />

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
        </main>

        {!isAuthRoute ? <Footer /> : null}
      </div>

      <ToastLayer toasts={toasts} onRemove={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />

      {!isAuthRoute && !isExamRoute ? (
        <Suspense fallback={null}>
          <ChatBotAIAssistant />
        </Suspense>
      ) : null}
    </div>
  )
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <Router>
          <AppShell />
        </Router>
      </ThemeProvider>
    </MotionConfig>
  )
}
