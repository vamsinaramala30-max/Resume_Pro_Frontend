import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useSeo, injectJsonLd } from '../lib/seo.js'
import { readJSON, STORAGE_KEYS } from '../lib/storage.js'
import { updateAuthUser, clearSessionArtifacts } from '../lib/authStore.js'
import { apiMe, apiLogout, apiUpdateProfile, apiUploadAvatar } from '../lib/api.js'
import { apiGetMyResumes } from '../lib/apiResume.js'
import { isPremiumUser } from '../lib/premium.js'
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

export default function Profile() {
  useSeo({
    title: 'Profile | Resume PRO',
    description: 'Manage your profile details, subscription, and account settings.',
    canonicalUrl: window.location?.href,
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
      <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-20">
        <div className="mx-auto max-w-4xl">
          <div className="animate-pulse space-y-6">
            <div className="h-24 bg-surface-elevated rounded-3xl border border-border" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="h-28 bg-surface-elevated rounded-2xl border border-border" />
              ))}
            </div>
            <div className="h-64 bg-surface-elevated rounded-3xl border border-border" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-20">
      <div className="mx-auto max-w-4xl">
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
              onClick={() => setError(null)}
              className="ml-auto text-error hover:text-error/70 transition"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}

        {/* Header */}
        <div className="mb-6 rounded-2xl border border-border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-card">
          <div>
            <p className="text-sm font-bold text-foreground">Account Identity &amp; Career Profile</p>
            <p className="text-xs text-muted">
              Manage your account name, email, and avatar here. Manage experience, education, skills, and projects in your Unified Career Profile.
            </p>
          </div>
          <Link
            to="/career/profile"
            className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110 transition shrink-0"
          >
            Open Career Profile
          </Link>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-4 min-w-0">
            {/* Avatar */}
            <div className="relative shrink-0">
              {user?.avatar && !avatarImgError ? (
                <img
                  src={user.avatar}
                  alt={formData.name || 'User avatar'}
                  onError={() => setAvatarImgError(true)}
                  className="w-20 h-20 rounded-full object-cover border-2 border-primary/40 shadow-md"
                />
              ) : (
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-3xl font-black text-slate-900">
                  {formData.name ? formData.name.charAt(0).toUpperCase() : 'U'}
                </div>
              )}
              {/* Online Status */}
              <span className="absolute bottom-1 right-1 h-4 w-4 rounded-full bg-green-500 border-2 border-background" />
              {/* Crown for premium */}
              {isPremiumUser(user) && (
                <div className="absolute -top-1 -right-1 h-6 w-6 rounded-full bg-primary flex items-center justify-center shadow-lg">
                  <Crown className="h-3 w-3 text-primary-foreground" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-black text-foreground break-words">{formData.name || 'User'}</h1>
              <p className="text-muted text-sm break-all">{formData.email || 'No email'}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs font-bold text-foreground hover:bg-surface-hover cursor-pointer transition">
              {uploadingAvatar ? <Loader2 className="h-3.5 w-3.5 animate-spin text-primary-text" /> : <Upload className="h-3.5 w-3.5 text-primary-text" />}
              {uploadingAvatar ? 'Uploading...' : user?.avatar ? 'Change Photo' : 'Upload Photo'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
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
                className="min-h-[40px] inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-700 dark:text-rose-400 hover:bg-rose-500/20 transition disabled:opacity-50"
                title="Remove avatar"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            ) : null}
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <motion.div
            whileHover={{ y: -4 }}
            className="p-4 rounded-2xl bg-card border border-border shadow-card hover:shadow-card-hover transition-shadow"
          >
            <FileText className="h-5 w-5 text-primary-text mb-2" />
            <div className="text-2xl font-black text-foreground">{resumeCount}</div>
            <div className="text-xs text-muted">{resumeCount === 1 ? 'Resume' : 'Resumes'}</div>
          </motion.div>

          <motion.div
            whileHover={{ y: -4 }}
            className="p-4 rounded-2xl bg-card border border-border shadow-card hover:shadow-card-hover transition-shadow"
          >
            <Award className="h-5 w-5 text-primary-text mb-2" />
            <div className="text-2xl font-black" style={{ color: getScoreColor(avgAtsScore) }}>
              {avgAtsScore}%
            </div>
            <div className="text-xs text-muted-foreground">ATS Score</div>
          </motion.div>

          <motion.div
            whileHover={{ y: -4 }}
            className="p-4 rounded-2xl bg-card border border-border shadow-card hover:shadow-card-hover transition-shadow"
          >
            <Crown className="h-5 w-5 text-primary mb-2" />
            <div className="text-2xl font-black text-foreground">
              {isPremiumUser(user) ? (
                <span className="bg-gradient-to-r from-amber-400 to-yellow-500 bg-clip-text text-transparent">
                  PRO
                </span>
              ) : (
                'FREE'
              )}
            </div>
            <div className="text-xs text-muted-foreground">Plan</div>
          </motion.div>

          <motion.div
            whileHover={{ y: -4 }}
            className="p-4 rounded-2xl bg-card border border-border shadow-card hover:shadow-card-hover transition-shadow"
          >
            <Calendar className="h-5 w-5 text-primary mb-2" />
            <div className="text-2xl font-black text-foreground">
              {user?.createdAt ? (
                <span className="text-sm text-foreground">
                  {new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                </span>
              ) : (
                '—'
              )}
            </div>
            <div className="text-xs text-muted-foreground">Member Since</div>
          </motion.div>
        </div>

        {/* Personal Information */}
        <section className="mb-8 rounded-3xl border border-border bg-card shadow-card p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-black flex items-center gap-2 text-foreground">
              <User className="h-5 w-5 text-primary" />
              Personal Information
            </h2>
            <button
              onClick={() => isEditing ? handleSaveProfile() : setIsEditing(true)}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:brightness-110 transition disabled:opacity-50"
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

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="text-sm font-medium text-muted">Full Name</span>
              {isEditing ? (
                <input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="mt-1 w-full min-h-[44px] rounded-xl bg-surface-elevated border border-border px-4 py-3 text-base sm:text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                  type="text"
                />
              ) : (
                <p className="mt-1 text-lg font-semibold text-foreground break-words">{formData.name || 'Not set'}</p>
              )}
            </label>

            <label className="block">
              <span className="text-sm font-medium text-muted">Email</span>
              <p className="mt-1 text-lg font-semibold text-foreground break-all">{formData.email}</p>
            </label>

            <label className="block">
              <span className="text-sm font-medium text-muted">Phone</span>
              {isEditing ? (
                <input
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="mt-1 w-full min-h-[44px] rounded-xl bg-surface-elevated border border-border px-4 py-3 text-base sm:text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                  type="tel"
                />
              ) : (
                <p className="mt-1 text-lg font-semibold text-foreground break-words">{formData.phone || 'Not set'}</p>
              )}
            </label>

            <label className="block">
              <span className="text-sm font-medium text-muted">Location</span>
              {isEditing ? (
                <input
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  className="mt-1 w-full min-h-[44px] rounded-xl bg-surface-elevated border border-border px-4 py-3 text-base sm:text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                  type="text"
                  placeholder="City, Country"
                />
              ) : (
                <p className="mt-1 text-lg font-semibold flex items-center gap-2 text-foreground break-words">
                  <MapPin className="h-4 w-4 text-muted shrink-0" />
                  {formData.location || 'Not set'}
                </p>
              )}
            </label>

            <label className="block md:col-span-2">
              <span className="text-sm font-medium text-muted">Profession</span>
              {isEditing ? (
                <input
                  value={formData.profession}
                  onChange={(e) => setFormData({ ...formData, profession: e.target.value })}
                  className="mt-1 w-full min-h-[44px] rounded-xl bg-surface-elevated border border-border px-4 py-3 text-base sm:text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                  type="text"
                  placeholder="e.g. Full Stack Developer"
                />
              ) : (
                <p className="mt-1 text-lg font-semibold flex items-center gap-2 text-foreground break-words">
                  <Briefcase className="h-4 w-4 text-muted shrink-0" />
                  {formData.profession || 'Not set'}
                </p>
              )}
            </label>
          </div>

          {isEditing && (
            <div className="mt-4 flex gap-3">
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
                className="px-4 py-2 rounded-xl border border-border bg-surface-elevated text-foreground font-semibold hover:bg-surface-hover transition"
              >
                Cancel
              </button>
            </div>
          )}
        </section>

        {/* Account & Security */}
        <section className="mb-8 rounded-3xl border border-border bg-card shadow-card p-6">
          <h2 className="text-xl font-black flex items-center gap-2 mb-6 text-foreground">
            <Shield className="h-5 w-5 text-primary" />
            Account Security
          </h2>

          <div className="space-y-2">
            <Link
              to="/settings"
              className="flex items-center justify-between p-4 rounded-xl bg-surface-elevated border border-border hover:bg-surface-hover hover:border-primary/30 transition"
            >
              <div className="flex items-center gap-3">
                <Key className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="font-semibold text-foreground">Change Password</p>
                  <p className="text-sm text-muted-foreground">Update your account password</p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            </Link>

            <Link
              to="/settings"
              className="flex items-center justify-between p-4 rounded-xl bg-surface-elevated border border-border hover:bg-surface-hover hover:border-primary/30 transition"
            >
              <div className="flex items-center gap-3">
                <Shield className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="font-semibold text-foreground">Privacy &amp; Session Settings</p>
                  <p className="text-sm text-muted-foreground">Manage account preferences and sign-out controls</p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            </Link>

            <button
              onClick={handleLogout}
              className="flex items-center justify-between w-full p-4 rounded-xl bg-surface-elevated border border-border hover:bg-error/5 hover:border-error/30 transition"
            >
              <div className="flex items-center gap-3">
                <LogOut className="h-5 w-5 text-error" />
                <div className="text-left">
                  <p className="font-semibold text-error">Sign Out</p>
                  <p className="text-sm text-muted-foreground">Sign out of your account</p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            </button>
          </div>
        </section>

        {/* Quick Links */}
        <section className="rounded-3xl border border-border bg-card shadow-card p-6">
          <h2 className="text-xl font-black flex items-center gap-2 mb-6 text-foreground">
            <Settings className="h-5 w-5 text-primary" />
            Quick Links
          </h2>

          <div className="grid gap-2 sm:grid-cols-2">
            <Link
              to="/career"
              className="flex items-center gap-3 p-4 rounded-xl bg-surface-elevated border border-border hover:bg-surface-hover hover:border-primary/30 transition"
            >
              <TrendingUp className="h-5 w-5 text-primary" />
              <span className="font-semibold text-foreground">Career Dashboard</span>
            </Link>

            <Link
              to="/career/profile"
              className="flex items-center gap-3 p-4 rounded-xl bg-surface-elevated border border-border hover:bg-surface-hover hover:border-primary/30 transition"
            >
              <Briefcase className="h-5 w-5 text-primary" />
              <span className="font-semibold text-foreground">Career Profile</span>
            </Link>

            <Link
              to="/resumes"
              className="flex items-center gap-3 p-4 rounded-xl bg-surface-elevated border border-border hover:bg-surface-hover hover:border-primary/30 transition"
            >
              <FileText className="h-5 w-5 text-primary" />
              <span className="font-semibold text-foreground">My Resumes</span>
            </Link>

            <Link
              to="/plans"
              className="flex items-center gap-3 p-4 rounded-xl bg-surface-elevated border border-border hover:bg-surface-hover hover:border-primary/30 transition"
            >
              <Crown className="h-5 w-5 text-primary" />
              <span className="font-semibold text-foreground">Upgrade Plan</span>
            </Link>

            <Link
              to="/settings"
              className="flex items-center gap-3 p-4 rounded-xl bg-surface-elevated border border-border hover:bg-surface-hover hover:border-primary/30 transition"
            >
              <Settings className="h-5 w-5 text-primary" />
              <span className="font-semibold text-foreground">Settings</span>
            </Link>

            <Link
              to="/help-center"
              className="flex items-center gap-3 p-4 rounded-xl bg-surface-elevated border border-border hover:bg-surface-hover hover:border-primary/30 transition"
            >
              <HelpCircle className="h-5 w-5 text-primary" />
              <span className="font-semibold text-foreground">Help Center</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}