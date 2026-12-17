import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useSeo } from '../lib/seo.js'
import { readJSON, STORAGE_KEYS } from '../lib/storage.js'
import { setAuthSession, updateAuthUser, clearSessionArtifacts } from '../lib/authStore.js'
import { useTheme } from '../lib/themeStore.jsx'
import { apiMe, apiLogout, apiChangePassword, apiUpdateProfile } from '../lib/api.js'
import { apiGetMyResumes } from '../lib/apiResume.js'
import { apiGetMyPayments, apiPaymentCancel } from '../lib/apiPayment.js'
import { isPremiumUser, isFounderUser } from '../lib/premium.js'
import { motion, AnimatePresence } from 'framer-motion'
import {
  User,
  Lock,
  Shield,
  Bell,
  Moon,
  Sun,
  Monitor,
  CreditCard,
  Eye,
  EyeOff,
  Key,
  LogOut,
  Check,
  X,
  AlertCircle,
  Loader2,
  Save,
  Download,
  Smartphone,
  Globe,
  Crown,
  ArrowLeft,
} from 'lucide-react'

const TABS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'appearance', label: 'Appearance', icon: Moon },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'billing', label: 'Billing', icon: CreditCard },
  { id: 'privacy', label: 'Privacy & Data', icon: Shield },
]

export default function Settings() {
  useSeo({
    title: 'Settings | Resume PRO',
    description: 'Adjust your account settings, preferences, and security options.',
    canonicalUrl: typeof window !== 'undefined' ? window.location?.href : '',
  })

  const navigate = useNavigate()
  const { theme, setTheme } = useTheme()

  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('profile')
  const [saving, setSaving] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [cancelingSubscription, setCancelingSubscription] = useState(false)
  const [payments, setPayments] = useState([])
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  const [profileForm, setProfileForm] = useState({
    name: '',
    phone: '',
    location: '',
    profession: '',
    bio: '',
  })

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [showPasswords, setShowPasswords] = useState({ current: false, new: false, confirm: false })

  const [notifications, setNotifications] = useState({
    emailUpdates: true,
    marketingEmails: false,
    resumeAlerts: true,
    securityAlerts: true,
  })

  const [privacy, setPrivacy] = useState({
    profileVisible: false,
    resumePublic: false,
    analytics: true,
  })

  useEffect(() => {
    async function loadUserData() {
      setLoading(true)
      try {
        const auth = readJSON(STORAGE_KEYS.auth, null)
        if (!auth?.token) {
          navigate('/auth')
          return
        }

        const { user: backendUser } = await apiMe(auth.token)
        const u = backendUser || auth.user
        if (u) {
          setUser(u)
          setProfileForm({
            name: u.name || '',
            phone: u.phone || '',
            location: u.location || '',
            profession: u.profession || '',
            bio: u.bio || '',
          })
          if (u.preferences?.notifications) {
            setNotifications((prev) => ({ ...prev, ...u.preferences.notifications }))
          }
          if (u.preferences?.privacy) {
            setPrivacy((prev) => ({ ...prev, ...u.preferences.privacy }))
          }
        }

        try {
          const payRes = await apiGetMyPayments({ token: auth.token })
          if (Array.isArray(payRes?.payments)) setPayments(payRes.payments)
        } catch {
          // Ignore if no payments yet
        }
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          clearSessionArtifacts()
          navigate('/auth')
          return
        }
        const auth = readJSON(STORAGE_KEYS.auth, null)
        if (auth?.user) {
          setUser(auth.user)
          setProfileForm({
            name: auth.user.name || '',
            phone: auth.user.phone || '',
            location: auth.user.location || '',
            profession: auth.user.profession || '',
            bio: auth.user.bio || '',
          })
        }
      } finally {
        setLoading(false)
      }
    }

    loadUserData()
  }, [navigate])

  const getPasswordStrength = (password) => {
    if (!password) return { score: 0, label: 'None', color: 'bg-muted' }
    let score = 0
    if (password.length >= 8) score += 25
    if (password.length >= 12) score += 15
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 20
    if (/\d/.test(password)) score += 20
    if (/[^a-zA-Z0-9]/.test(password)) score += 20

    const levels = [
      { threshold: 0, label: 'Very Weak', color: 'bg-rose-500' },
      { threshold: 25, label: 'Weak', color: 'bg-rose-500' },
      { threshold: 50, label: 'Fair', color: 'bg-amber-500' },
      { threshold: 70, label: 'Good', color: 'bg-yellow-500' },
      { threshold: 85, label: 'Strong', color: 'bg-emerald-500' },
    ]
    const level = [...levels].reverse().find((l) => score >= l.threshold)
    return { score: Math.min(100, score), label: level.label, color: level.color }
  }

  const passwordStrength = getPasswordStrength(passwordForm.newPassword)

  const handleSaveProfile = async () => {
    setSaving(true)
    setError(null)
    setSuccess(null)
    try {
      const auth = readJSON(STORAGE_KEYS.auth, null)
      if (!auth?.token) {
        navigate('/auth')
        return
      }
      const res = await apiUpdateProfile(auth.token, profileForm)
      const nextUser = res?.user || { ...user, ...profileForm }
      setUser(nextUser)
      updateAuthUser(nextUser)
      setSuccess('Profile updated successfully')
      setTimeout(() => setSuccess(null), 3000)
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  const handleSavePreferences = async () => {
    setSaving(true)
    setError(null)
    setSuccess(null)
    try {
      const auth = readJSON(STORAGE_KEYS.auth, null)
      if (!auth?.token) {
        navigate('/auth')
        return
      }
      const res = await apiUpdateProfile(auth.token, {
        preferences: { notifications, privacy },
      })
      const nextUser = res?.user || { ...user, preferences: { notifications, privacy } }
      setUser(nextUser)
      updateAuthUser(nextUser)
      setSuccess('Preferences saved')
      setTimeout(() => setSuccess(null), 3000)
    } catch (e) {
      setError(e.message || 'Unable to save preferences')
    } finally {
      setSaving(false)
    }
  }

  const handleChangePassword = async () => {
    setError(null)
    setSuccess(null)
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setError('Passwords do not match')
      return
    }
    if (passwordForm.newPassword.length < 6) {
      setError('Password must be at least 6 characters')
      return
    }
    setSaving(true)
    try {
      const auth = readJSON(STORAGE_KEYS.auth, null)
      if (!auth?.token) {
        navigate('/auth')
        return
      }
      const res = await apiChangePassword(auth.token, {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      })
      if (res?.token) {
        const latest = readJSON(STORAGE_KEYS.auth, auth) || {}
        setAuthSession({
          ...latest,
          token: res.token,
          user: res.user || latest.user,
          updatedAt: Date.now(),
        })
      }
      setSuccess('Password changed successfully')
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setTimeout(() => setSuccess(null), 3000)
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  const handleExportAllData = async () => {
    setExporting(true)
    setError(null)
    try {
      const auth = readJSON(STORAGE_KEYS.auth, null)
      if (!auth?.token) {
        navigate('/auth')
        return
      }
      const resumes = await apiGetMyResumes({ token: auth.token }).catch(() => [])
      const bundle = {
        exportedAt: new Date().toISOString(),
        user: {
          id: user?.id,
          name: user?.name,
          email: user?.email,
          phone: user?.phone,
          location: user?.location,
          profession: user?.profession,
          plan: user?.plan,
        },
        resumes: Array.isArray(resumes) ? resumes : [],
      }
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `resume-pro-export-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      setSuccess('Account data exported')
    } catch (e) {
      setError(e?.message || 'Failed to export data')
    } finally {
      setExporting(false)
    }
  }

  const handleLogout = async () => {
    try {
      await apiLogout()
    } catch {
      // ignore
    }
    clearSessionArtifacts()
    navigate('/auth', { replace: true })
  }

  const handleCancelSubscription = async () => {
    if (!user?.subscriptionEndDate) return
    const accessEnd = new Date(user.subscriptionEndDate).toLocaleDateString('en-IN');
    const confirmed = window.confirm(
      `Cancel Premium? Your paid access will remain available until ${accessEnd}. This one-time purchase does not auto-renew, and cancellation does not issue a refund.`
    )
    if (!confirmed) return

    setCancelingSubscription(true)
    setError(null)
    setSuccess(null)
    try {
      const auth = readJSON(STORAGE_KEYS.auth, null)
      if (!auth?.token) {
        navigate('/auth')
        return
      }
      const response = await apiPaymentCancel({ token: auth.token })
      if (!response?.user) throw new Error('Subscription cancellation could not be confirmed.')
      setUser(response.user)
      updateAuthUser(response.user)
      setSuccess(response.message || 'Premium cancellation was recorded.')
    } catch (e) {
      setError(e?.message || 'Unable to cancel Premium.')
    } finally {
      setCancelingSubscription(false)
    }
  }

  const premium = isPremiumUser(user)
  const founder = isFounderUser(user)
  const entitlementTier = String(user?.entitlementTier || '').toUpperCase()
  const currentPlanName = founder
    ? 'Founder Premium (Lifetime)'
    : premium
      ? entitlementTier === 'PRO_YEARLY' ? 'Premium Yearly' : 'Premium Monthly'
      : 'Free'
  const currentFeatures = founder || premium
    ? [
        'Unlimited cloud-saved resumes',
        'All Free and Premium templates',
        `${user?.entitlements?.aiDailyLimit || 150} AI assistant requests per day`,
        'Resume snapshots and restore',
      ]
    : [
        `Up to ${user?.entitlements?.maxResumes || 3} cloud-saved resumes`,
        'Free ATS-safe templates',
        `${user?.entitlements?.aiDailyLimit || 10} AI assistant requests per day`,
        'PDF and print export',
      ]

  if (loading) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-10">
        <div className="mx-auto max-w-4xl animate-pulse space-y-6">
          <div className="h-10 bg-surface-elevated rounded-xl w-48" />
          <div className="h-80 bg-surface-elevated rounded-2xl" />
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-8">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center gap-4 mb-8">
          <Link to="/profile" className="p-2 rounded-xl bg-surface-elevated border border-border hover:bg-surface-hover transition">
            <ArrowLeft className="h-5 w-5 text-foreground" />
          </Link>
          <h1 className="font-display text-3xl font-normal text-foreground">Settings</h1>
        </div>

        <div className="flex flex-col md:flex-row gap-6">
          <nav className="w-full md:w-52 shrink-0 flex flex-nowrap overflow-x-auto no-scrollbar max-w-full md:flex-col md:overflow-visible gap-1.5 pb-1 md:pb-0">
            {TABS.map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  onClick={() => { setActiveTab(tab.id); setError(null); setSuccess(null) }}
                  className={`flex min-h-[38px] sm:min-h-[42px] items-center gap-2 sm:gap-2.5 px-3 sm:px-4 py-2 sm:py-3 rounded-lg text-left font-medium text-xs sm:text-sm whitespace-nowrap transition-colors ${
                    activeTab === tab.id
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted hover:bg-surface-hover hover:text-foreground'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </nav>

          <div className="flex-1 min-w-0">
            {error && (
              <div className="mb-5 flex items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4">
                <AlertCircle className="h-5 w-5 text-rose-500 shrink-0" />
                <p className="text-rose-500 text-sm flex-1">{error}</p>
                <button onClick={() => setError(null)} className="text-rose-500"><X className="h-4 w-4" /></button>
              </div>
            )}

            {success && (
              <div className="mb-5 flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                <Check className="h-5 w-5 text-emerald-500 shrink-0" />
                <p className="text-emerald-600 dark:text-emerald-400 text-sm flex-1">{success}</p>
              </div>
            )}

            <AnimatePresence mode="wait">
              {activeTab === 'profile' && (
                <motion.div key="profile" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}>
                  <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-card space-y-5">
                    <h2 className="text-lg font-medium flex items-center gap-2 text-foreground">
                      <User className="h-4 w-4 text-primary-text" aria-hidden="true" /> Profile Information
                    </h2>
                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">Full Name</label>
                        <input
                          value={profileForm.name}
                          onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                          className="w-full min-h-[44px] rounded-xl bg-background border border-border px-4 py-3 text-base sm:text-sm text-foreground outline-none focus:border-primary"
                          type="text"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">Email</label>
                        <input
                          value={user?.email || ''}
                          disabled
                          className="w-full min-h-[44px] rounded-xl bg-surface-elevated border border-border px-4 py-3 text-base sm:text-sm text-muted cursor-not-allowed"
                          type="email"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">Phone</label>
                        <input
                          value={profileForm.phone}
                          onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                          className="w-full min-h-[44px] rounded-xl bg-background border border-border px-4 py-3 text-base sm:text-sm text-foreground outline-none focus:border-primary"
                          type="tel"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">Location</label>
                        <input
                          value={profileForm.location}
                          onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })}
                          className="w-full min-h-[44px] rounded-xl bg-background border border-border px-4 py-3 text-base sm:text-sm text-foreground outline-none focus:border-primary"
                          type="text"
                          placeholder="City, Country"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">Profession</label>
                        <input
                          value={profileForm.profession}
                          onChange={(e) => setProfileForm({ ...profileForm, profession: e.target.value })}
                          className="w-full min-h-[44px] rounded-xl bg-background border border-border px-4 py-3 text-base sm:text-sm text-foreground outline-none focus:border-primary"
                          type="text"
                          placeholder="e.g. Full Stack Developer"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">Bio</label>
                        <textarea
                          value={profileForm.bio}
                          onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                          className="w-full rounded-xl bg-background border border-border px-4 py-3 text-base sm:text-sm text-foreground outline-none resize-none h-24 focus:border-primary"
                          placeholder="Tell us about yourself..."
                        />
                      </div>
                    </div>
                    <button
                      onClick={handleSaveProfile}
                      disabled={saving}
                      className="flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold hover:brightness-110 transition disabled:opacity-50"
                    >
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      Save Changes
                    </button>
                  </section>
                </motion.div>
              )}

              {activeTab === 'security' && (
                <motion.div key="security" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }} className="space-y-6">
                  <section className="rounded-2xl border border-border bg-card p-6 shadow-card">
                    <div className="mb-4 flex items-center justify-between p-4 rounded-xl bg-surface border border-border">
                      <div>
                        <p className="font-medium text-foreground text-sm">Email Verification</p>
                        <p className="text-xs text-muted">{user?.email}</p>
                      </div>
                      {user?.emailVerified ? (
                        <span className="px-2.5 py-1 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 text-xs font-medium">
                          Verified
                        </span>
                      ) : (
                        <Link
                          to={`/verify?mode=verify&email=${encodeURIComponent(user?.email || '')}`}
                          className="px-3 py-1.5 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 text-xs font-semibold hover:bg-amber-500/20 transition"
                        >
                          Verify Email
                        </Link>
                      )}
                    </div>
                    <h2 className="text-lg font-medium flex items-center gap-2 mb-5 text-foreground">
                      <Lock className="h-4 w-4 text-primary-text" /> Change Password
                    </h2>
                    {user?.hasPassword === false || (user?.provider === 'google' && user?.hasPassword !== true) ? (
                      <div className="rounded-xl border border-border bg-surface-elevated p-4 text-sm text-muted">
                        Your account signs in via Google or Email OTP and does not have a local password set.
                      </div>
                    ) : (
                    <div className="space-y-4 max-w-md">
                      {[
                        { key: 'currentPassword', vis: 'current', label: 'Current Password' },
                        { key: 'newPassword', vis: 'new', label: 'New Password' },
                        { key: 'confirmPassword', vis: 'confirm', label: 'Confirm New Password' },
                      ].map((item) => (
                        <div key={item.key}>
                          <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">{item.label}</label>
                          <div className="relative">
                            <input
                              value={passwordForm[item.key]}
                              onChange={(e) => setPasswordForm({ ...passwordForm, [item.key]: e.target.value })}
                              className="w-full min-h-[44px] rounded-xl bg-background border border-border px-4 py-3 pr-12 text-base sm:text-sm text-foreground outline-none focus:border-primary"
                              type={showPasswords[item.vis] ? 'text' : 'password'}
                            />
                            <button
                              type="button"
                              aria-label={`${showPasswords[item.vis] ? 'Hide' : 'Show'} ${item.label}`}
                              onClick={() => setShowPasswords({ ...showPasswords, [item.vis]: !showPasswords[item.vis] })}
                              className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 inline-flex items-center justify-center rounded-lg text-muted hover:text-foreground"
                            >
                              {showPasswords[item.vis] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                          {item.key === 'newPassword' && passwordForm.newPassword && (
                            <div className="mt-2">
                              <div className="h-1.5 rounded-full bg-surface-elevated overflow-hidden">
                                <div className={`h-full transition-all ${passwordStrength.color}`} style={{ width: `${passwordStrength.score}%` }} />
                              </div>
                              <p className="text-[10px] text-muted mt-1 uppercase font-semibold">{passwordStrength.label}</p>
                            </div>
                          )}
                        </div>
                      ))}

                      <button
                        onClick={handleChangePassword}
                        disabled={saving || !passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword}
                        className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary-hover transition-colors disabled:opacity-50 text-sm"
                      >
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Key className="h-4 w-4" />}
                        Change Password
                      </button>
                    </div>
                    )}
                  </section>

                  <section className="rounded-2xl border border-border bg-card p-6 shadow-card">
                    <h2 className="text-lg font-medium flex items-center gap-2 mb-4 text-foreground">
                      <Smartphone className="h-4 w-4 text-primary-text" /> Session Control
                    </h2>
                    <div className="flex items-center justify-between p-4 rounded-xl bg-surface border border-border mb-4">
                      <div className="flex items-center gap-3">
                        <Globe className="h-4 w-4 text-muted" />
                        <div>
                          <p className="font-medium text-foreground text-sm">Current Browser Session</p>
                          <p className="text-xs text-muted">Authenticated via rotating refresh cookie</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 text-xs font-medium">Active</span>
                    </div>
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 font-medium hover:bg-rose-500/10 transition-colors text-sm"
                    >
                      <LogOut className="h-4 w-4" /> Sign Out &amp; Revoke Refresh Token
                    </button>
                  </section>
                </motion.div>
              )}

              {activeTab === 'appearance' && (
                <motion.div key="appearance" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}>
                  <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-card">
                    <h2 className="text-lg font-medium flex items-center gap-2 mb-2 text-foreground">
                      <Moon className="h-4 w-4 text-primary-text" aria-hidden="true" /> Theme
                    </h2>
                    <p className="text-sm text-muted mb-6">Choose your preferred workspace appearance.</p>
                    <div className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-3">
                      {[
                        { id: 'light', label: 'Light', icon: Sun },
                        { id: 'dark', label: 'Dark', icon: Moon },
                        { id: 'system', label: 'System', icon: Monitor },
                      ].map((t) => {
                        const Icon = t.icon
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setTheme(t.id)}
                            className={`p-4 min-h-[76px] rounded-xl border transition ${
                              theme === t.id
                                ? 'border-primary bg-primary/10 text-foreground'
                                : 'border-border bg-surface-elevated text-muted hover:text-foreground'
                            }`}
                          >
                            <Icon className="h-7 w-7 mx-auto mb-2 text-primary-text" aria-hidden="true" />
                            <p className="font-semibold text-sm">{t.label}</p>
                          </button>
                        )
                      })}
                    </div>
                  </section>
                </motion.div>
              )}

              {activeTab === 'notifications' && (
                <motion.div key="notifications" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}>
                  <section className="rounded-2xl border border-border bg-card p-6 shadow-card space-y-4">
                    <h2 className="text-lg font-medium flex items-center gap-2 text-foreground">
                      <Bell className="h-4 w-4 text-primary-text" /> Notification Preferences
                    </h2>
                    {[
                      { key: 'emailUpdates', title: 'Product Updates', desc: 'Get notified about new templates and builder improvements' },
                      { key: 'marketingEmails', title: 'Tips & Guides', desc: 'Receive ATS and career guidance emails' },
                      { key: 'resumeAlerts', title: 'Resume Score Alerts', desc: 'Show ATS score improvement suggestions' },
                      { key: 'securityAlerts', title: 'Security Alerts', desc: 'Alerts for password resets and sign-ins' },
                    ].map((opt) => (
                      <label key={opt.key} className="flex items-center justify-between p-4 rounded-xl bg-surface border border-border cursor-pointer">
                        <div>
                          <p className="font-medium text-foreground text-sm">{opt.title}</p>
                          <p className="text-xs text-muted">{opt.desc}</p>
                        </div>
                        <input
                          type="checkbox"
                          checked={Boolean(notifications[opt.key])}
                          onChange={(e) => setNotifications({ ...notifications, [opt.key]: e.target.checked })}
                          className="h-5 w-5 accent-primary"
                        />
                      </label>
                    ))}
                    <button
                      onClick={handleSavePreferences}
                      disabled={saving}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary-hover transition-colors disabled:opacity-50"
                    >
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      Save Preferences
                    </button>
                  </section>
                </motion.div>
              )}

              {activeTab === 'billing' && (
                <motion.div key="billing" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }} className="space-y-6">
                  <section className="rounded-2xl border border-border bg-card p-6 shadow-card">
                    <h2 className="text-lg font-medium flex items-center gap-2 mb-4 text-foreground">
                      <CreditCard className="h-4 w-4 text-primary-text" /> Subscription
                    </h2>
                    <div className="p-4 rounded-xl bg-surface border border-border flex items-center justify-between">
                      <div>
                        <p className="text-base font-medium text-foreground">
                          {currentPlanName}
                        </p>
                        <p className="text-sm text-muted">
                          {founder
                            ? 'Lifetime Premium access for the owner account. Founder status does not grant administrator privileges.'
                            : premium
                              ? user?.subscriptionEndDate
                                ? user?.subscriptionStatus === 'canceled'
                                  ? `Canceled — access remains active through ${new Date(user.subscriptionEndDate).toLocaleDateString('en-IN')}.`
                                  : `Access through ${new Date(user.subscriptionEndDate).toLocaleDateString('en-IN')}; this purchase does not auto-renew.`
                                : 'Lifetime or manually provisioned Premium access.'
                              : user?.subscriptionStatus === 'expired' && user?.subscriptionEndDate
                                ? `Premium access ended ${new Date(user.subscriptionEndDate).toLocaleDateString('en-IN')}. Your Free features remain available.`
                                : 'Free access is active. Upgrade only when you need Premium features.'}
                        </p>
                      </div>
                      {premium ? <Crown className="h-7 w-7 text-primary-text" /> : null}
                    </div>
                    <div className="mt-4 rounded-xl border border-border bg-surface p-4">
                      <p className="text-sm font-medium text-foreground">Features included</p>
                      <ul className="mt-2 grid gap-1.5 sm:grid-cols-2 text-xs text-muted">
                        {currentFeatures.map((feature) => <li key={feature}>• {feature}</li>)}
                      </ul>
                    </div>
                    {premium && !founder && user?.subscriptionEndDate ? (
                      <div className="mt-4 rounded-xl border border-border bg-surface p-4">
                        <p className="text-sm text-foreground">
                          Paid access ends {new Date(user.subscriptionEndDate).toLocaleDateString('en-IN')}. Premium purchases are one-time and are not automatically renewed.
                        </p>
                        {user?.subscriptionStatus === 'canceled' || user?.cancelAtPeriodEnd ? (
                          <p className="mt-2 text-xs text-muted">Cancellation is recorded; your existing paid access will not be removed early.</p>
                        ) : (
                          <button
                            type="button"
                            onClick={handleCancelSubscription}
                            disabled={cancelingSubscription}
                            className="mt-3 min-h-[44px] rounded-lg border border-border px-4 py-2 text-sm text-foreground hover:bg-surface-hover disabled:opacity-60"
                          >
                            {cancelingSubscription ? 'Recording cancellation…' : 'Cancel Premium'}
                          </button>
                        )}
                      </div>
                    ) : null}
                    <Link
                      to="/plans"
                      className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary-hover transition-colors text-sm"
                    >
                      <Crown className="h-4 w-4" />
                      {premium ? 'View Plans' : 'View Premium plans'}
                    </Link>
                  </section>

                  {payments.length > 0 && (
                    <section className="rounded-2xl border border-border bg-card p-6 shadow-card">
                      <h3 className="text-base font-medium text-foreground mb-3">Payment History</h3>
                      <div className="space-y-2">
                        {payments.map((p) => (
                          <div key={p.id} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between p-3 rounded-xl bg-surface border border-border text-sm">
                            <div className="min-w-0">
                              <span className="font-medium text-foreground">
                                {p.planId === 'PRO_YEARLY' ? 'Premium Yearly' : p.planId === 'PRO_MONTHLY' ? 'Premium Monthly' : p.plan || 'Premium'}
                              </span>
                              <span className="block truncate text-xs font-mono text-muted sm:ml-2 sm:inline">#{p.paymentId || p.orderId || 'Pending order'}</span>
                              <span className="block text-xs text-muted">
                                {p.createdAt ? new Date(p.createdAt).toLocaleDateString('en-IN') : 'Date unavailable'}
                                {p.subscriptionEndDate ? ` · access through ${new Date(p.subscriptionEndDate).toLocaleDateString('en-IN')}` : ''}
                              </span>
                            </div>
                            <div className="text-left sm:text-right font-mono tabular-nums">
                              <span className="font-medium text-foreground">
                                {new Intl.NumberFormat('en-IN', { style: 'currency', currency: p.currency || 'INR' }).format(Number(p.amount || 0) / 100)}
                              </span>
                              <span className={`block text-xs sm:inline sm:ml-2 uppercase ${p.status === 'failed' || p.status === 'refunded' ? 'text-rose-600 dark:text-rose-400' : 'text-muted'}`}>
                                {p.status === 'created' ? 'pending' : p.status === 'partially_refunded' ? 'partially refunded' : p.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </motion.div>
              )}

              {activeTab === 'privacy' && (
                <motion.div key="privacy" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }} className="space-y-6">
                  <section className="rounded-2xl border border-border bg-card p-6 shadow-card space-y-4">
                    <h2 className="text-lg font-medium flex items-center gap-2 text-foreground">
                      <Shield className="h-4 w-4 text-primary-text" /> Privacy Settings
                    </h2>
                    {[
                      { key: 'analytics', title: 'Usage Diagnostics', desc: 'Allow anonymous product telemetry to improve ATS matching' },
                    ].map((opt) => (
                      <label key={opt.key} className="flex items-center justify-between p-4 rounded-xl bg-surface border border-border cursor-pointer">
                        <div>
                          <p className="font-medium text-foreground text-sm">{opt.title}</p>
                          <p className="text-xs text-muted">{opt.desc}</p>
                        </div>
                        <input
                          type="checkbox"
                          checked={Boolean(privacy[opt.key])}
                          onChange={(e) => setPrivacy({ ...privacy, [opt.key]: e.target.checked })}
                          className="h-5 w-5 accent-primary"
                        />
                      </label>
                    ))}
                    <button
                      onClick={handleSavePreferences}
                      disabled={saving}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary-hover transition-colors disabled:opacity-50"
                    >
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      Save Privacy Preferences
                    </button>
                  </section>

                  <section className="rounded-2xl border border-border bg-card p-6 shadow-card space-y-4">
                    <h2 className="text-base font-medium text-foreground">Export Your Data</h2>
                    <p className="text-sm text-muted">Download a JSON backup of your profile and all saved cloud resumes.</p>
                    <button
                      onClick={handleExportAllData}
                      disabled={exporting}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-border bg-surface text-foreground font-medium hover:bg-surface-hover transition-colors text-sm disabled:opacity-50"
                    >
                      {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                      Download JSON Archive
                    </button>
                  </section>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  )
}
