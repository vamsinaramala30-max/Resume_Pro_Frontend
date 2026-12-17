import { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence, LayoutGroup, useScroll, useMotionValueEvent, useReducedMotion } from 'framer-motion'
import { isMotionDomAvailable } from '../lib/motionConfig.js'
import { isPremiumUser } from '../lib/premium.js'
import { useAuth } from '../lib/authStore.js'
import { readJSON, STORAGE_KEYS } from '../lib/storage.js'
import { apiListApplications, apiListInterviews } from '../lib/apiCareer.js'
import { getDueReminders } from '../lib/career/careerHelpers.js'
import { MAIN_NAV_ITEMS, GUEST_NAV_ITEMS, isNavItemActive } from '../lib/navigation.js'
import {
  Home,
  User,
  Settings,
  LogOut,
  Crown,
  Bell,
  Menu,
  X,
  ChevronDown,
  Layout,
  Star,
  FileSignature,
  Zap,
  Sun,
  Moon,
  Briefcase,
  LayoutDashboard,
  UserCheck,
  FolderOpen,
} from 'lucide-react'

const dropdownVariants = {
  hidden: { opacity: 0, y: 6 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] },
  },
  exit: { opacity: 0, y: 4, transition: { duration: 0.12 } },
}

const mobileMenuVariants = {
  hidden: { height: 0, opacity: 0 },
  visible: {
    height: 'auto',
    opacity: 1,
    transition: { height: { duration: 0.2, ease: [0.22, 1, 0.36, 1] }, opacity: { duration: 0.16 } },
  },
  exit: { height: 0, opacity: 0, transition: { height: { duration: 0.16 }, opacity: { duration: 0.1 } } },
}

function NotificationPanel({ notifications = [], onMarkRead, onMarkAllRead, onSelectNotification, onClose }) {
  const unreadCount = notifications.filter((n) => !n.read).length

  return (
    <motion.div
      variants={dropdownVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      role="region"
      aria-label="Notifications"
      className="fixed inset-x-3 top-[4.5rem] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 rounded-xl border border-border bg-card ring-1 ring-black/5 dark:ring-white/10 shadow-elevation-4 overflow-hidden z-50"
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3 bg-card">
        <h3 className="font-medium text-sm text-foreground">Notifications</h3>
        <div className="flex items-center gap-2">
          {unreadCount > 0 && onMarkAllRead && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onMarkAllRead()
              }}
              className="min-h-[32px] px-2 rounded-md text-xs font-medium text-primary-text hover:bg-surface-hover transition-colors cursor-pointer"
            >
              Mark all read
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="sm:hidden inline-flex h-8 w-8 items-center justify-center rounded-md text-muted hover:text-foreground hover:bg-surface-hover"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="max-h-[min(22rem,calc(100dvh-10rem))] overflow-y-auto divide-y divide-border/60">
        {unreadCount === 0 && notifications.length === 0 ? (
          <div className="p-8 text-center text-muted">
            <Bell className="mx-auto h-6 w-6 mb-2 opacity-40" aria-hidden="true" />
            <p className="text-xs font-medium">No new notifications</p>
          </div>
        ) : (
          notifications.map((notif) => (
            <button
              type="button"
              key={notif.id}
              onClick={() => {
                onMarkRead?.(notif.id)
                if (notif.link) onSelectNotification?.(notif.link)
              }}
              className={`w-full text-left p-4 hover:bg-surface-hover cursor-pointer transition-colors relative ${
                !notif.read ? 'bg-primary/10 border-l-2 border-l-primary' : ''
              }`}
            >
              <div className="flex items-start gap-3">
                {!notif.read && (
                  <span className="mt-1.5 h-2 w-2 rounded-full bg-primary flex-shrink-0" aria-hidden="true" />
                )}
                <div className="flex-1 min-w-0">
                  <p className={`text-xs font-medium text-foreground truncate ${!notif.read ? 'font-semibold' : ''}`}>
                    {notif.title}
                  </p>
                  <p className="text-xs text-muted line-clamp-2 mt-0.5">{notif.message}</p>
                  <p className="text-[10px] text-muted/80 mt-1.5 font-medium">{notif.time}</p>
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    </motion.div>
  )
}

function UserMenuDropdown({ user, isPremium, currentPath, onLogout, onClose }) {
  const menuItems = [
    { to: '/career', label: 'Home Dashboard', icon: LayoutDashboard },
    { to: '/career/profile', label: 'Career Profile', icon: UserCheck },
    { to: '/career/documents', label: 'Documents', icon: FolderOpen },
    { to: '/career/jobs', label: 'Job Tracker', icon: Briefcase },
    { to: '/resumes', label: 'My Resumes', icon: FileSignature },
    { to: '/profile', label: 'Account Profile', icon: User },
    { to: '/settings', label: 'Settings', icon: Settings },
    { to: '/plans', label: 'Plans & Pricing', icon: Zap },
  ]

  if (isPremium) {
    menuItems.push({ to: '/premium/dashboard', label: 'Subscription Status', icon: Crown })
  }

  return (
    <motion.div
      variants={dropdownVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      role="menu"
      aria-label="Account menu"
      className="fixed inset-x-3 top-[4.5rem] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-64 max-h-[calc(100dvh-5.5rem)] overflow-y-auto rounded-xl border border-border bg-card ring-1 ring-black/5 dark:ring-white/10 p-1.5 shadow-elevation-4 z-50"
    >
      <div className="rounded-lg border border-border/70 bg-surface px-3 py-2.5 mb-1.5">
        <div className="text-sm font-medium text-foreground truncate">{user?.name || 'User Profile'}</div>
        <div className="text-xs text-muted truncate mt-0.5">{user?.email}</div>
        {isPremium && (
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-primary/15 border border-primary/30 px-2 py-0.5 text-[11px] font-medium text-primary-text">
            <Star className="h-3 w-3 text-primary-text" aria-hidden="true" />
            Premium Member
          </div>
        )}
      </div>

      <div className="space-y-0.5">
        {menuItems.map((item) => {
          const isActive = currentPath === item.to
          return (
            <Link
              key={item.to}
              to={item.to}
              role="menuitem"
              aria-current={isActive ? 'page' : undefined}
              onClick={onClose}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors group min-h-[40px] ${
                isActive
                  ? 'bg-surface-hover text-foreground font-medium border-l-2 border-primary'
                  : 'text-foreground/85 hover:bg-surface-hover hover:text-foreground'
              }`}
            >
              <item.icon
                className={`h-4 w-4 transition-colors shrink-0 ${
                  isActive ? 'text-primary-text' : 'text-muted group-hover:text-foreground'
                }`}
                aria-hidden="true"
              />
              <span className="truncate">{item.label}</span>
            </Link>
          )
        })}
      </div>

      <div className="border-t border-border mt-1 pt-1">
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onClose()
            onLogout()
          }}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-error hover:bg-error/10 transition-colors cursor-pointer min-h-[38px]"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          Logout
        </button>
      </div>
    </motion.div>
  )
}

function UserAvatar({ user, onClick, active }) {
  const [imgError, setImgError] = useState(false)
  const initial = user?.name ? user.name.charAt(0).toUpperCase() : user?.email?.charAt(0).toUpperCase() || 'U'

  useEffect(() => {
    setImgError(false)
  }, [user?.avatar])

  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={active}
      aria-haspopup="menu"
      className={`group relative flex h-8 w-8 min-[360px]:h-9 min-[360px]:w-9 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary text-xs font-semibold text-primary-foreground shadow-sm transition-colors cursor-pointer ring-offset-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary overflow-hidden ${
        active ? 'ring-2 ring-primary' : 'hover:bg-primary-hover'
      }`}
      aria-label="Toggle user panel"
    >
      {user?.avatar && !imgError ? (
        <img
          src={user.avatar}
          alt={user?.name || 'User avatar'}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover bg-surface-elevated"
        />
      ) : (
        <span className="relative z-10 select-none">{initial}</span>
      )}
    </button>
  )
}

export default function GlobalHeader({ user, onLogout, theme, toggleTheme }) {
  const location = useLocation()
  const navigate = useNavigate()
  const userId = user?.id || null

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [notifPanelOpen, setNotifPanelOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [scrolled, setScrolled] = useState(false)
  const shouldReduceMotion = useReducedMotion()
  const { scrollY } = useScroll()

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const nextScrolled = latest > 10
    setScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled))
  })

  const userMenuRef = useRef(null)
  const notifPanelRef = useRef(null)

  const isPremium = isPremiumUser(user)

  const { token: liveToken } = useAuth()
  const authToken = liveToken || readJSON(STORAGE_KEYS.auth, null)?.token || null

  useEffect(() => {
    let active = true
    if (!userId || !authToken) {
      setNotifications([])
      if (!userId) {
        try {
          localStorage.removeItem('royalNotifications')
        } catch {
          // ignore storage errors
        }
      }
      return () => { active = false }
    }

    const NOTIF_KEY = `royalNotifications_${userId}`
    try {
      const stored = localStorage.getItem(NOTIF_KEY)
      if (stored) {
        setNotifications(JSON.parse(stored))
      } else {
        setNotifications([])
      }
    } catch {
      setNotifications([])
    }

    const loadReminders = () => {
      Promise.all([
        apiListInterviews().catch(() => ({ interviews: [] })),
        apiListApplications().catch(() => ({ applications: [] })),
      ]).then(([ivRes, appRes]) => {
        if (!active) return
        const reminders = getDueReminders(ivRes?.interviews || [], appRes?.applications || [])
        setNotifications((prev) => {
          const readIds = new Set(prev.filter((n) => n.read).map((n) => n.id))
          const next = reminders.map((r) => ({
            id: r.id,
            title: r.title,
            message: r.subtitle,
            time: new Date(r.at).toLocaleString(),
            read: readIds.has(r.id),
            link: r.link,
          }))
          try {
            localStorage.setItem(NOTIF_KEY, JSON.stringify(next))
          } catch {
            // ignore storage quota errors
          }
          return next
        })
      })
    }

    loadReminders()
    const intervalId = window.setInterval(loadReminders, 5 * 60 * 1000)

    return () => {
      active = false
      window.clearInterval(intervalId)
    }
  }, [userId, authToken])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false)
      }
      if (notifPanelRef.current && !notifPanelRef.current.contains(e.target)) {
        setNotifPanelOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setUserMenuOpen(false)
        setNotifPanelOpen(false)
        setMobileMenuOpen(false)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    setMobileMenuOpen(false)
    setUserMenuOpen(false)
    setNotifPanelOpen(false)
  }, [location.pathname])

  const handleMarkRead = (id) => {
    const updated = notifications.map((n) => (n.id === id ? { ...n, read: true } : n))
    setNotifications(updated)
    if (!userId) return
    try {
      localStorage.setItem(`royalNotifications_${userId}`, JSON.stringify(updated))
    } catch {
      // ignore storage quota errors
    }
  }

  const handleMarkAllRead = () => {
    const updated = notifications.map((n) => ({ ...n, read: true }))
    setNotifications(updated)
    if (!userId) return
    try {
      localStorage.setItem(`royalNotifications_${userId}`, JSON.stringify(updated))
    } catch {
      // ignore storage quota errors
    }
  }

  const guestIcons = {
    'guest-home': Home,
    'guest-templates': Layout,
    'guest-plans': Zap,
  }

  const navLinks = user
    ? MAIN_NAV_ITEMS
    : GUEST_NAV_ITEMS.map((item) => ({ ...item, icon: guestIcons[item.id] || Home }))

  const hasUnread = notifications.some((n) => !n.read)

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 border-b bg-card transition-[background-color,border-color,box-shadow] duration-200 ${
        scrolled
          ? 'border-border shadow-card'
          : 'border-border/80'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1360px] w-full items-center justify-between px-3 min-[360px]:px-4 sm:px-6 lg:px-8 gap-1.5 min-[360px]:gap-2">
        <Link
          to={user ? '/career' : '/'}
          className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg min-w-0 shrink"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-background overflow-hidden p-1 transition-transform duration-150 group-hover:scale-[1.03]">
            <img src="/resumePro.png" alt="Resume PRO Icon" className="h-full w-full object-contain" />
          </div>
          <span className="text-[15px] min-[360px]:text-base font-semibold tracking-tight text-foreground whitespace-nowrap truncate">
            Resume PRO
          </span>
        </Link>

        <LayoutGroup id="desktop-header-nav">
          <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
            {navLinks.map((link) => {
              const isActive = isNavItemActive(link, location.pathname)
              const Icon = link.icon
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative group rounded-lg px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary flex items-center gap-2 whitespace-nowrap ${
                    isActive
                      ? 'text-foreground font-medium'
                      : 'text-muted hover:text-foreground hover:bg-surface-hover/50 font-normal'
                  }`}
                >
                  {isActive &&
                    (!shouldReduceMotion && isMotionDomAvailable() ? (
                      <motion.span
                        layoutId="header-active-nav"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-lg bg-surface-hover"
                      />
                    ) : (
                      <span className="absolute inset-0 rounded-lg bg-surface-hover" />
                    ))}
                  <Icon
                    className={`relative z-10 h-3.5 w-3.5 transition-colors shrink-0 ${
                      isActive ? 'text-primary-text' : 'text-muted group-hover:text-foreground'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="relative z-10">{link.label}</span>
                </Link>
              )
            })}
          </nav>
        </LayoutGroup>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {isPremium && (
            <Link
              to="/premium/dashboard"
              className="hidden items-center gap-1 rounded-md border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary-text hover:bg-primary/15 transition-colors sm:inline-flex"
            >
              <Crown className="h-3 w-3" aria-hidden="true" />
              PRO
            </Link>
          )}
          {toggleTheme && (
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-8 w-8 min-[360px]:h-9 min-[360px]:w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-hover hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Moon className="h-4 w-4" aria-hidden="true" /> : <Sun className="h-4 w-4" aria-hidden="true" />}
            </button>
          )}
          {!isPremium && user && (
            <Link
              to="/plans"
              className="hidden items-center gap-1.5 rounded-lg border border-border bg-surface hover:bg-surface-hover px-3 py-1.5 text-xs font-medium text-foreground transition-colors md:inline-flex"
            >
              <Zap className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
              <span className="lg:hidden xl:inline">Upgrade to PRO</span>
              <span className="hidden lg:inline xl:hidden">Upgrade</span>
            </Link>
          )}

          <div className="relative" ref={notifPanelRef}>
            <button
              type="button"
              onClick={() => {
                setNotifPanelOpen(!notifPanelOpen)
                setUserMenuOpen(false)
                setMobileMenuOpen(false)
              }}
              className={`relative inline-flex h-8 w-8 min-[360px]:h-9 min-[360px]:w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-hover hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                notifPanelOpen ? 'bg-surface-hover text-foreground' : ''
              }`}
              aria-label="View notifications"
              aria-expanded={notifPanelOpen}
              aria-haspopup="true"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {hasUnread && (
                <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-primary ring-2 ring-card" />
              )}
            </button>

            <AnimatePresence>
              {notifPanelOpen && (
                <NotificationPanel
                  notifications={notifications}
                  onMarkRead={handleMarkRead}
                  onMarkAllRead={handleMarkAllRead}
                  onSelectNotification={(link) => {
                    setNotifPanelOpen(false)
                    navigate(link)
                  }}
                  onClose={() => setNotifPanelOpen(false)}
                />
              )}
            </AnimatePresence>
          </div>

          {user ? (
            <div className="relative flex items-center" ref={userMenuRef}>
              <div className="flex items-center gap-0.5">
                <UserAvatar
                  user={user}
                  active={userMenuOpen}
                  onClick={() => {
                    setUserMenuOpen(!userMenuOpen)
                    setNotifPanelOpen(false)
                    setMobileMenuOpen(false)
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(!userMenuOpen)
                    setNotifPanelOpen(false)
                    setMobileMenuOpen(false)
                  }}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                  className="hidden sm:inline-flex h-8 w-7 items-center justify-center rounded-lg text-muted hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                  aria-label="Toggle navigation menu"
                >
                  <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${userMenuOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
              </div>

              <AnimatePresence>
                {userMenuOpen && (
                  <UserMenuDropdown
                    user={user}
                    isPremium={isPremium}
                    currentPath={location.pathname}
                    onLogout={onLogout}
                    onClose={() => setUserMenuOpen(false)}
                  />
                )}
              </AnimatePresence>
            </div>
          ) : (
            <Link
              to="/auth"
              className="inline-flex h-8 min-[360px]:h-9 items-center justify-center rounded-lg bg-primary px-2.5 min-[360px]:px-3.5 text-xs sm:text-sm font-medium text-primary-foreground hover:bg-primary-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap"
            >
              Sign In
            </Link>
          )}

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(!mobileMenuOpen)
              setUserMenuOpen(false)
              setNotifPanelOpen(false)
            }}
            className="inline-flex h-8 w-8 min-[360px]:h-9 min-[360px]:w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-hover hover:text-foreground lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors cursor-pointer"
            aria-label={mobileMenuOpen ? 'Close main navigation menu' : 'Open main navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            id="mobile-nav-drawer"
            variants={mobileMenuVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="border-t border-border bg-card shadow-elevation-4 lg:hidden overflow-hidden"
          >
            <nav
              aria-label="Mobile navigation"
              className="flex flex-col p-3 sm:p-4 gap-1 max-h-[calc(100dvh-4.25rem)] overflow-y-auto overscroll-contain"
            >
              {user && (
                <Link
                  to="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="mb-2 flex items-center gap-3 rounded-xl border border-border bg-surface p-3 hover:bg-surface-hover transition-colors"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary text-sm font-semibold text-primary-foreground overflow-hidden">
                    {user?.avatar ? (
                      <img src={user.avatar} alt={user?.name || 'User'} className="h-full w-full object-cover bg-surface-elevated" />
                    ) : (
                      <span>{user?.name ? user.name.charAt(0).toUpperCase() : user?.email?.charAt(0).toUpperCase() || 'U'}</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium text-foreground truncate">{user?.name || 'User Profile'}</span>
                      {isPremium && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-primary/15 border border-primary/30 px-1.5 py-0.5 text-[10px] font-medium text-primary-text shrink-0">
                          PRO
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted truncate">{user?.email}</p>
                  </div>
                </Link>
              )}

              {navLinks.map((link) => {
                const isActive = isNavItemActive(link, location.pathname)
                const Icon = link.icon
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm transition-colors min-h-[44px] ${
                      isActive
                        ? 'bg-surface-hover text-foreground font-medium border-l-2 border-primary'
                        : 'text-foreground/85 hover:bg-surface-hover hover:text-foreground'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-primary-text' : 'text-muted'}`} aria-hidden="true" />
                    <span>{link.label}</span>
                  </Link>
                )
              })}

              {user ? (
                <div className="mt-2 pt-2 border-t border-border flex flex-col gap-1">
                  {[
                    { to: '/career/documents', label: 'Documents', icon: FolderOpen },
                    { to: '/profile', label: 'Account Profile', icon: User },
                    { to: '/settings', label: 'Settings', icon: Settings },
                  ].map((item) => {
                    const isActive = location.pathname === item.to
                    const Icon = item.icon
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileMenuOpen(false)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors min-h-[44px] ${
                          isActive
                            ? 'bg-surface-hover text-foreground border-l-2 border-primary'
                            : 'text-foreground/85 hover:bg-surface-hover hover:text-foreground'
                        }`}
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-primary-text' : 'text-muted'}`} aria-hidden="true" />
                        <span>{item.label}</span>
                      </Link>
                    )
                  })}
                  <Link
                    to={isPremium ? '/premium/dashboard' : '/plans'}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={location.pathname === (isPremium ? '/premium/dashboard' : '/plans') ? 'page' : undefined}
                    className="flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-primary-text hover:bg-primary/10 transition-colors min-h-[44px]"
                  >
                    {isPremium ? (
                      <Crown className="h-4 w-4 text-primary-text shrink-0" aria-hidden="true" />
                    ) : (
                      <Zap className="h-4 w-4 text-primary-text shrink-0" aria-hidden="true" />
                    )}
                    <span>{isPremium ? 'Subscription Status' : 'Upgrade & Plans'}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false)
                      onLogout()
                    }}
                    className="mt-1 flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-error hover:bg-error/10 transition-colors min-h-[44px] text-left cursor-pointer"
                  >
                    <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              ) : (
                <Link
                  to="/auth"
                  onClick={() => setMobileMenuOpen(false)}
                  className="mt-3 flex items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover transition-colors min-h-[44px]"
                >
                  Sign In
                </Link>
              )}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
