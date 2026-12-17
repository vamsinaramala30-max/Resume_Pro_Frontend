import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useSeo, injectJsonLd } from '../lib/seo.js'
import { readJSON, STORAGE_KEYS } from '../lib/storage.js'
import { updateAuthUser, clearSessionArtifacts } from '../lib/authStore.js'
import { apiMe, apiLogout, apiUpdateProfile, apiUploadAvatar } from '../lib/api.js'
import { apiGetMyResumes } from '../lib/apiResume.js'
import { isPremiumUser, isFounderUser } from '../lib/premium.js'
import { calculateATSScore, getScoreColor } from '../lib/atsScore.js'
import { useToasts } from '../lib/toastStore.js'
import { motion } from 'framer-motion'
import {
  User,
  Mail,
  Phone,
  Calendar,
  Crown,
  FileText,
  Shield,
  Key,
  LogOut,
  Edit2,
  Check,
  X,
  Settings,
  Bell,
  Moon,
  Sun,
  Monitor,
  HelpCircle,
  ChevronRight,
  Award,
  Clock,
  MapPin,
  Briefcase,
  ExternalLink,
  Loader2,
  AlertCircle,
  TrendingUp,
  Upload,
  Trash2,
} from 'lucide-react'

// Page-specific styles. The translucent gradient layers over the theme background,
// so it follows both light and dark themes.
const pageClass =
  'min-h-full bg-background bg-[linear-gradient(160deg,rgba(100,116,139,0.12)_0%,rgba(59,130,246,0.04)_45%,rgba(59,130,246,0.14)_100%)] px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-20'
const containerClass = 'mx-auto max-w-5xl'
const cardClass = 'rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgba(15,23,42,0.06),0_8px_24px_-12px_rgba(15,23,42,0.18)]'
const focusClass = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background'
const iconChipClass = 'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary-text'
const sectionHeadingClass = 'flex items-center gap-3 text-lg font-semibold text-foreground'
const fieldLabelClass = 'text-sm font-medium text-foreground/70'
const fieldValueClass = 'mt-1.5 flex items-center gap-2.5 text-base font-semibold text-foreground'
const fieldIconClass = 'h-4 w-4 shrink-0 text-primary-text'
const inputClass =
  'mt-1.5 w-full min-h-[44px] rounded-xl bg-surface-elevated border border-border px-4 py-3 text-base sm:text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition'
const rowClass = `flex items-center justify-between gap-3 w-full rounded-xl border border-border bg-card p-3 text-left transition-colors ${focusClass}`
const linkRowClass = `${rowClass} hover:border-primary/40 hover:bg-primary/5`

const quickLinks = [
  { to: '/career', label: 'Career Dashboard', Icon: TrendingUp },
  { to: '/career/profile', label: 'Career Profile', Icon: Briefcase },
  { to: '/resumes', label: 'My Resumes', Icon: FileText },
  { to: '/plans', label: 'Upgrade Plan', Icon: Crown },
  { to: '/settings', label: 'Settings', Icon: Settings },
  { to: '/help-center', label: 'Help Center', Icon: HelpCircle },
]

export default function Profile() {
  useSeo({
    title: 'Profile | Resume PRO',
    description: 'Manage your profile details, subscription, and account settings.',
    canonicalUrl: typeof window !== 'undefined' ? window.location?.href : '',
  })

  injectJsonLd('profile-jsonld', {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Profile | Resume PRO',
  })

  // State
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isEditing, setIsEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [avatarImgError, setAvatarImgError] = useState(false)
  const [resumeCount, setResumeCount] = useState(0)
  const [avgAtsScore, setAvgAtsScore] = useState(0)
  const { addToast } = useToasts()

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    bio: '',
    location: '',
    profession: '',
  })

  const navigate = useNavigate()

  // Load user and resume data
  useEffect(() => {
    async function loadUserData() {
      setLoading(true)
      try {
        const auth = readJSON(STORAGE_KEYS.auth, null)
        if (!auth?.token || !auth?.user) {
          navigate('/auth')
          return
        }

        // Fetch user from backend
        try {
          const result = await apiMe(auth.token)
          if (result?.user) {
            setUser(result.user)
            setFormData({
              name: result.user.name || '',
              email: result.user.email || '',
              phone: result.user.phone || '',
              bio: result.user.bio || '',
              location: result.user.location || '',
              profession: result.user.profession || '',
            })

            updateAuthUser({ ...auth.user, ...result.user })
          } else {
            setUser(auth.user)
            setFormData({
              name: auth.user.name || '',
              email: auth.user.email || '',
              phone: auth.user.phone || '',
              bio: auth.user.bio || '',
              location: auth.user.location || '',
              profession: auth.user.profession || '',
            })
          }
        } catch (err) {
          if (err?.status === 401 || err?.status === 403) {
            clearSessionArtifacts()
            navigate('/auth')
            return
          }
          setUser(auth.user)
          setFormData({
            name: auth.user.name || '',
            email: auth.user.email || '',
            phone: auth.user.phone || '',
            bio: auth.user.bio || '',
            location: auth.user.location || '',
            profession: auth.user.profession || '',
          })
        }

        // Load resumes
        try {
          const data = await apiGetMyResumes({ token: auth.token })
          if (Array.isArray(data)) {
            setResumeCount(data.length)
            if (data.length > 0) {
              let totalScore = 0
              let scoredCount = 0
              data.forEach((resume) => {
                if (resume.payload) {
                  const score = calculateATSScore(resume.payload)
                  totalScore += score.total
                  scoredCount++
                }
              })
              if (scoredCount > 0) {
                setAvgAtsScore(Math.round(totalScore / scoredCount))
              }
            }
          }
        } catch (e) {
          console.error('Failed to load resumes:', e)
        }
      } catch (e) {
        setError(e.message)
      } finally {
        setLoading(false)
      }
    }

    loadUserData()
  }, [navigate])

  // Handle logout
  const handleLogout = async () => {
    try {
      await apiLogout()
    } catch {
      // Ignore logout errors
    }
    clearSessionArtifacts()
    navigate('/auth', { replace: true })
  }

  // Save profile
  const handleSaveProfile = async () => {
    setError(null)
    if (!formData.name.trim()) {
      setError('Full name is required.')
      return
    }
    setSaving(true)
    try {
      const auth = readJSON(STORAGE_KEYS.auth, null)
      if (!auth?.token) {
        navigate('/auth')
        return
      }
      const payload = {
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        bio: formData.bio.trim(),
        location: formData.location.trim(),
        profession: formData.profession.trim(),
      }
      const res = await apiUpdateProfile(auth.token, payload)
      const nextUser = res?.user || { ...user, ...payload }
      setUser(nextUser)
      updateAuthUser(nextUser)
      setIsEditing(false)
      addToast('success', 'Profile Saved', 'Your profile details have been updated.')
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  const handleAvatarUpload = async (file) => {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please select a JPEG, PNG, or WebP image.')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Avatar image must be 2 MB or smaller.')
      return
    }
    setError(null)
    setUploadingAvatar(true)
    try {
      const auth = readJSON(STORAGE_KEYS.auth, null)
      if (!auth?.token) {
        navigate('/auth')
        return
      }
      const uploaded = await apiUploadAvatar(file, auth.token)
      if (!uploaded?.url) throw new Error('Upload succeeded without a public URL.')
      const updated = await apiUpdateProfile(auth.token, { avatar: uploaded.url })
      const nextUser = updated?.user || { ...user, avatar: uploaded.url }
      setAvatarImgError(false)
      setUser(nextUser)
      updateAuthUser(nextUser)
      addToast('success', 'Avatar Updated', 'Your profile photo is now saved.')
    } catch (e) {
      setError(e?.message || 'Failed to upload avatar.')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleRemoveAvatar = async () => {
    setError(null)
    setUploadingAvatar(true)
    try {
      const auth = readJSON(STORAGE_KEYS.auth, null)
      if (!auth?.token) {
        navigate('/auth')
        return
      }
      const updated = await apiUpdateProfile(auth.token, { avatar: null })
      const nextUser = updated?.user || { ...user, avatar: null }
      setUser(nextUser)
      updateAuthUser(nextUser)
      addToast('success', 'Avatar Removed', 'Profile photo cleared.')
    } catch (e) {
      setError(e?.message || 'Failed to remove avatar.')
    } finally {
      setUploadingAvatar(false)
    }
  }

  // Loading skeleton
  if (loading) {
    return (
      <div className={pageClass}>
        <div className={containerClass}>
          <div className="animate-pulse space-y-6">
            <div className={`h-52 ${cardClass}`} />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className={`h-32 ${cardClass}`} />
              ))}
            </div>
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
              <div className={`h-96 ${cardClass}`} />
              <div className={`h-96 ${cardClass}`} />
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={pageClass}>
      <div className={containerClass}>
        {/* Error Alert */}
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 flex items-center gap-3 rounded-2xl border border-error/30 bg-error/10 p-4"
          >
            <AlertCircle className="h-5 w-5 text-error shrink-0" />
            <p className="text-error text-sm">{error}</p>
            <button
              type="button"
              aria-label="Dismiss error"
              onClick={() => setError(null)}
              className="ml-auto text-error hover:text-error/70 transition"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}

        {/* Profile Header */}
        <header className={`mb-6 overflow-hidden ${cardClass}`}>
          <div className="flex flex-col gap-5 p-5 sm:p-7 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:gap-5 sm:text-left min-w-0">
              {/* Avatar */}
              <div className="relative shrink-0">
                {user?.avatar && !avatarImgError ? (
                  <img
                    src={user.avatar}
                    alt={formData.name || 'User avatar'}
                    onError={() => setAvatarImgError(true)}
                    className="w-24 h-24 rounded-full object-cover ring-2 ring-primary ring-offset-4 ring-offset-card"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-full bg-primary flex items-center justify-center text-3xl font-semibold text-primary-foreground ring-2 ring-primary/40 ring-offset-4 ring-offset-card">
                    {formData.name ? formData.name.charAt(0).toUpperCase() : 'U'}
                  </div>
                )}
                {/* Online Status */}
                <span className="absolute bottom-1 right-1 h-4 w-4 rounded-full bg-green-500 border-2 border-card" />
                {/* Crown for premium */}
                {isPremiumUser(user) && (
                  <div className="absolute -top-1 -right-1 h-7 w-7 rounded-full bg-primary border-2 border-card flex items-center justify-center">
                    <Crown className="h-3.5 w-3.5 text-primary-foreground" />
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-foreground break-words">{formData.name || 'User'}</h1>
                {formData.profession ? (
                  <p className="mt-0.5 text-sm font-semibold text-primary-text break-words">{formData.profession}</p>
                ) : null}
                <p className="mt-1 text-sm text-foreground/70 break-all">{formData.email || 'No email'}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 md:shrink-0">
              <label className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:border-primary/40 hover:bg-primary/5 focus-within:ring-2 focus-within:ring-primary cursor-pointer transition-colors">
                {uploadingAvatar ? <Loader2 className="h-4 w-4 animate-spin text-primary-text" /> : <Upload className="h-4 w-4 text-primary-text" />}
                {uploadingAvatar ? 'Uploading...' : user?.avatar ? 'Change Photo' : 'Upload Photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={uploadingAvatar}
                  onChange={(e) => {
                    handleAvatarUpload(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </label>
              {user?.avatar ? (
                <button
                  type="button"
                  onClick={handleRemoveAvatar}
                  disabled={uploadingAvatar}
                  className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-500/20 transition-colors disabled:opacity-50 ${focusClass}`}
                  title="Remove avatar"
                >
                  <Trash2 className="h-4 w-4" />
                  Remove
                </button>
              ) : null}
            </div>
          </div>

          {/* Career Profile callout */}
          <div className="flex flex-col gap-3 border-t border-border bg-primary/5 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
            <div>
              <p className="text-sm font-bold text-foreground">Account Identity &amp; Career Profile</p>
              <p className="mt-0.5 text-sm text-foreground/70">
                Manage your account name, email, and avatar here. Manage experience, education, skills, and projects in your Unified Career Profile.
              </p>
            </div>
            <Link
              to="/career/profile"
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:brightness-110 transition shrink-0 ${focusClass}`}
            >
              Open Career Profile
              <ExternalLink className="h-4 w-4" />
            </Link>
          </div>
        </header>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-6">
          <div className={`p-4 sm:p-5 ${cardClass}`}>
            <span className={iconChipClass}><FileText className="h-4 w-4" /></span>
            <div className="mt-3 text-2xl font-mono font-semibold tabular-nums text-foreground">{resumeCount}</div>
            <div className="text-sm text-foreground/70">{resumeCount === 1 ? 'Resume' : 'Resumes'}</div>
          </div>

          <div className={`p-4 sm:p-5 ${cardClass}`}>
            <span className={iconChipClass}><Award className="h-4 w-4" /></span>
            <div className="mt-3 text-2xl font-mono font-semibold tabular-nums" style={{ color: getScoreColor(avgAtsScore) }}>
              {avgAtsScore}%
            </div>
            <div className="text-sm text-foreground/70">ATS Score</div>
          </div>

          <div className={`p-4 sm:p-5 ${cardClass}`}>
            <span className={iconChipClass}><Crown className="h-4 w-4" /></span>
            <div className="mt-3 text-2xl font-semibold text-foreground">
              {isFounderUser(user) ? (
                <span className="text-primary-text">FOUNDER</span>
              ) : isPremiumUser(user) ? (
                <span className="text-primary-text">PRO</span>
              ) : (
                'FREE'
              )}
            </div>
            <div className="text-sm text-foreground/70">Plan</div>
          </div>

          <div className={`p-4 sm:p-5 ${cardClass}`}>
            <span className={iconChipClass}><Calendar className="h-4 w-4" /></span>
            <div className="mt-3 text-2xl font-mono font-semibold tabular-nums text-foreground">
              {user?.createdAt
                ? new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
                : '—'}
            </div>
            <div className="text-sm text-foreground/70">Member Since</div>
          </div>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* Personal Information */}
        <section className={`min-w-0 p-5 sm:p-7 ${cardClass}`}>
          <div className="flex items-center justify-between gap-3 border-b border-border pb-5 mb-6">
            <h2 className={sectionHeadingClass}>
              <span className={iconChipClass}><User className="h-4 w-4" /></span>
              Personal Information
            </h2>
            <button
              onClick={() => isEditing ? handleSaveProfile() : setIsEditing(true)}
              disabled={saving}
              className={`flex min-h-[44px] items-center gap-2 px-5 py-2 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary-hover transition-colors disabled:opacity-50 ${focusClass}`}
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isEditing ? (
                <Check className="h-4 w-4" />
              ) : (
                <Edit2 className="h-4 w-4" />
              )}
              {isEditing ? 'Save' : 'Edit'}
            </button>
          </div>

          <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
            <label className="block">
              <span className={fieldLabelClass}>Full Name</span>
              {isEditing ? (
                <input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className={inputClass}
                  type="text"
                />
              ) : (
                <p className={fieldValueClass}>
                  <User className={fieldIconClass} />
                  <span className="min-w-0 break-words">{formData.name || 'Not set'}</span>
                </p>
              )}
            </label>

            <label className="block">
              <span className={fieldLabelClass}>Email</span>
              <p className={fieldValueClass}>
                <Mail className={fieldIconClass} />
                <span className="min-w-0 break-all">{formData.email}</span>
              </p>
            </label>

            <label className="block">
              <span className={fieldLabelClass}>Phone</span>
              {isEditing ? (
                <input
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className={inputClass}
                  type="tel"
                />
              ) : (
                <p className={fieldValueClass}>
                  <Phone className={fieldIconClass} />
                  <span className="min-w-0 break-words">{formData.phone || 'Not set'}</span>
                </p>
              )}
            </label>

            <label className="block">
              <span className={fieldLabelClass}>Location</span>
              {isEditing ? (
                <input
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  className={inputClass}
                  type="text"
                  placeholder="City, Country"
                />
              ) : (
                <p className={fieldValueClass}>
                  <MapPin className={fieldIconClass} />
                  <span className="min-w-0 break-words">{formData.location || 'Not set'}</span>
                </p>
              )}
            </label>

            <label className="block sm:col-span-2">
              <span className={fieldLabelClass}>Profession</span>
              {isEditing ? (
                <input
                  value={formData.profession}
                  onChange={(e) => setFormData({ ...formData, profession: e.target.value })}
                  className={inputClass}
                  type="text"
                  placeholder="e.g. Full Stack Developer"
                />
              ) : (
                <p className={fieldValueClass}>
                  <Briefcase className={fieldIconClass} />
                  <span className="min-w-0 break-words">{formData.profession || 'Not set'}</span>
                </p>
              )}
            </label>
          </div>

          {isEditing && (
            <div className="mt-6 flex gap-3 border-t border-border pt-5">
              <button
                onClick={() => {
                  setIsEditing(false)
                  setFormData({
                    name: user?.name || '',
                    email: user?.email || '',
                    phone: user?.phone || '',
                    bio: user?.bio || '',
                    location: user?.location || '',
                    profession: user?.profession || '',
                  })
                }}
                className={`min-h-[44px] px-5 py-2 rounded-xl border border-border bg-surface-elevated text-sm text-foreground font-semibold hover:bg-surface-hover transition ${focusClass}`}
              >
                Cancel
              </button>
            </div>
          )}
        </section>

        <div className="min-w-0 space-y-6">
        {/* Account & Security */}
        <section className={`p-5 ${cardClass}`}>
          <h2 className={`mb-4 ${sectionHeadingClass}`}>
            <span className={iconChipClass}><Shield className="h-4 w-4" /></span>
            Account Security
          </h2>

          <div className="space-y-2">
            {[
              { title: 'Change Password', text: 'Update your account password', Icon: Key },
              { title: 'Privacy & Session Settings', text: 'Manage account preferences and sign-out controls', Icon: Shield },
            ].map(({ title, text, Icon }) => (
              <Link key={title} to="/settings" className={linkRowClass}>
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className="h-5 w-5 shrink-0 text-primary-text" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">{title}</p>
                    <p className="text-xs text-foreground/70">{text}</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-foreground/60" />
              </Link>
            ))}

            <button onClick={handleLogout} className={`${rowClass} hover:bg-error/5 hover:border-error/40`}>
              <div className="flex items-center gap-3">
                <LogOut className="h-5 w-5 shrink-0 text-error" />
                <div>
                  <p className="text-sm font-semibold text-error">Sign Out</p>
                  <p className="text-xs text-foreground/70">Sign out of your account</p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-foreground/60" />
            </button>
          </div>
        </section>

        {/* Quick Links */}
        <section className={`p-5 ${cardClass}`}>
          <h2 className={`mb-4 ${sectionHeadingClass}`}>
            <span className={iconChipClass}><Settings className="h-4 w-4" /></span>
            Quick Links
          </h2>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {quickLinks.map(({ to, label, Icon }) => (
              <Link key={to} to={to} className={linkRowClass}>
                <span className="flex items-center gap-3">
                  <Icon className="h-5 w-5 shrink-0 text-primary-text" />
                  <span className="text-sm font-semibold text-foreground">{label}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-foreground/60" />
              </Link>
            ))}
          </div>
        </section>
        </div>
        </div>
      </div>
    </div>
  )
}
