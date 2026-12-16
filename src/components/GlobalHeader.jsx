import { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { isPremiumUser } from '../lib/premium.js'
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
  hidden: { opacity: 0, y: 10, scale: 0.97 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: 'spring', duration: 0.22, bounce: 0.08 },
  },
  exit: { opacity: 0, y: 6, scale: 0.97, transition: { duration: 0.14 } },
}

const mobileMenuVariants = {
  hidden: { height: 0, opacity: 0 },
  visible: {
    height: 'auto',
    opacity: 1,
    transition: { height: { type: 'spring', duration: 0.28, bounce: 0 }, opacity: { duration: 0.18 } },
  },
  exit: { height: 0, opacity: 0, transition: { height: { duration: 0.18 }, opacity: { duration: 0.12 } } },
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
      className="fixed inset-x-3 top-[5.25rem] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-3 sm:w-80 rounded-2xl border border-border bg-card shadow-2xl overflow-hidden z-50"
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3.5 bg-card/90 backdrop-blur-md">
        <h3 className="font-semibold text-sm text-foreground">Notifications</h3>
        <div className="flex items-center gap-2">
          {unreadCount > 0 && onMarkAllRead && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onMarkAllRead()
              }}
              className="min-h-[32px] px-2 rounded-lg text-xs font-medium text-primary-text hover:bg-surface-hover hover:underline transition-colors cursor-pointer"
            >
              Mark all read
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="sm:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-hover"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="max-h-[min(22rem,calc(100dvh-10rem))] overflow-y-auto divide-y divide-border/50">
        {unreadCount === 0 && notifications.length === 0 ? (
          <div className="p-8 text-center text-muted">
            <Bell className="mx-auto h-8 w-8 mb-2 opacity-30" aria-hidden="true" />
            <p className="text-xs font-medium">All caught up!</p>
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
                !notif.read ? 'bg-primary/5' : ''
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

function UserMenuDropdown({ user, isPremium, onLogout, onClose }) {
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
      className="fixed inset-x-3 top-[5.25rem] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-3 sm:w-64 max-h-[calc(100dvh-6.5rem)] overflow-y-auto rounded-2xl border border-border bg-card p-2 shadow-2xl z-50"
    >
      <div className="border-b border-border px-3 py-3 mb-1">
        <div className="text-sm font-semibold text-foreground truncate">{user?.name || 'User Profile'}</div>
        <div className="text-xs text-muted truncate mt-0.5">{user?.email}</div>
        {isPremium && (
          <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-primary/15 border border-primary/25 px-2 py-1 text-[11px] font-semibold text-primary-text w-fit">
            <Star className="h-3 w-3 fill-primary text-primary-text" aria-hidden="true" />
            Premium Member
          </div>
        )}
      </div>

      <div className="space-y-0.5">
        {menuItems.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            role="menuitem"
            onClick={onClose}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-foreground/85 hover:bg-surface-hover hover:text-foreground transition-all group min-h-[40px]"
          >
            <item.icon className="h-4 w-4 text-muted group-hover:text-foreground transition-colors shrink-0" aria-hidden="true" />
            <span className="truncate">{item.label}</span>
          </Link>
        ))}
      </div>

      <div className="border-t border-border mt-1 pt-1">
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onClose()
            onLogout()
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-error hover:bg-error/10 transition-all cursor-pointer min-h-[40px]"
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
      className={`group relative flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-amber-600 text-sm font-bold text-slate-950 transition-all hover:scale-105 cursor-pointer ring-offset-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary overflow-hidden ${
        active ? 'ring-2 ring-amber-400' : 'hover:ring-2 hover:ring-amber-400/50'
      }`}
      aria-label="Toggle user panel"
    >
      {user?.avatar && !imgError ? (
        <img
          src={user.avatar}
          alt={user?.name || 'User avatar'}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="relative z-10">{initial}</span>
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

  const userMenuRef = useRef(null)
  const notifPanelRef = useRef(null)

  const isPremium = isPremiumUser(user)

  useEffect(() => {
    let active = true
    const NOTIF_KEY = 'royalNotifications'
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

    if (!userId) return () => { active = false }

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
  }, [userId])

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
    try {
      localStorage.setItem('royalNotifications', JSON.stringify(updated))
    } catch {
      // ignore storage quota errors
    }
  }

  const handleMarkAllRead = () => {
    const updated = notifications.map((n) => ({ ...n, read: true }))
    setNotifications(updated)
    try {
      localStorage.setItem('royalNotifications', JSON.stringify(updated))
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
    <header className="fixed top-3 sm:top-4 left-1/2 -translate-x-1/2 w-[calc(100%-1rem)] sm:w-[95%] max-w-[1360px] z-50 rounded-2xl border border-border bg-card/90 backdrop-blur-xl shadow-card-hover transition-all duration-300">
      <div className="mx-auto flex h-16 w-full items-center justify-between px-2.5 sm:px-5 lg:px-6 gap-1.5 sm:gap-2">
        <Link
          to={user ? '/career' : '/'}
          className="flex items-center gap-2 sm:gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl min-w-0 shrink"
        >
          <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl transition-all group-hover:bg-primary/15 group-hover:scale-105 ring-1 ring-primary/25 overflow-hidden p-1">
            <img src="/resumePro.png" alt="Resume PRO Icon" className="h-full w-full object-contain" />
          </div>
          <span className="text-[15px] min-[360px]:text-base sm:text-lg font-bold tracking-tight text-foreground whitespace-nowrap truncate">
            Resume <span className="text-primary-text">PRO</span>
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-0.5 xl:gap-1 lg:flex">
          {navLinks.map((link) => {
            const isActive = isNavItemActive(link, location.pathname)
            const Icon = link.icon
            return (
              <Link
                key={link.to}
                to={link.to}
                aria-current={isActive ? 'page' : undefined}
                className={`group relative rounded-xl px-3 xl:px-3.5 py-2 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary flex items-center gap-2 whitespace-nowrap ${
                  isActive ? 'text-foreground font-semibold' : 'text-muted hover:text-foreground'
                }`}
              >
                <Icon
                  className={`h-4 w-4 transition-colors shrink-0 ${
                    isActive ? 'text-primary-text' : 'text-muted group-hover:text-foreground'
                  }`}
                  aria-hidden="true"
                />
                <span className="relative z-10">{link.label}</span>
                <span
                  className={`absolute bottom-0 left-1/2 h-[2px] -translate-x-1/2 bg-primary transition-all duration-300 rounded-full ${
                    isActive ? 'w-1/2' : 'w-0 group-hover:w-1/2'
                  }`}
                />
                {isActive && (
                  <motion.span layoutId="desktop-nav-pill" className="absolute inset-0 rounded-xl bg-foreground/5" />
                )}
              </Link>
            )
          })}
        </nav>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {isPremium && (
            <Link
              to="/premium/dashboard"
              className="hidden items-center gap-1 rounded-full bg-gradient-to-r from-amber-500 to-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-md shadow-amber-500/10 hover:brightness-110 transition-all sm:inline-flex"
            >
              <Crown className="h-3 w-3 fill-slate-950" aria-hidden="true" />
              PRO
            </Link>
          )}
          {toggleTheme && (
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-surface-hover hover:text-foreground transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Moon className="h-4 w-4" aria-hidden="true" /> : <Sun className="h-4 w-4" aria-hidden="true" />}
            </button>
          )}
          {!isPremium && user && (
            <Link
              to="/plans"
              className="hidden items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/15 hover:bg-primary/25 px-3 py-2 text-xs font-bold text-primary-text transition-all md:inline-flex"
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
              className={`relative inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-surface-hover hover:text-foreground transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                notifPanelOpen ? 'bg-surface-hover text-foreground' : ''
              }`}
              aria-label="View notifications"
              aria-expanded={notifPanelOpen}
              aria-haspopup="true"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {hasUnread && (
                <span className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-primary ring-2 ring-background animate-pulse" />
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
                    onLogout={onLogout}
                    onClose={() => setUserMenuOpen(false)}
                  />
                )}
              </AnimatePresence>
            </div>
          ) : (
            <Link
              to="/auth"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-primary px-3 sm:px-4 text-xs sm:text-sm font-bold text-primary-foreground shadow-lg shadow-primary/10 hover:bg-primary-hover transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap"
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
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-surface-hover hover:text-foreground lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors cursor-pointer"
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
            className="border-t border-border bg-card/95 backdrop-blur-2xl lg:hidden overflow-hidden rounded-b-2xl"
          >
            <nav
              aria-label="Mobile navigation"
              className="flex flex-col p-3 sm:p-4 gap-1 max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain"
            >
              {navLinks.map((link) => {
                const isActive = isNavItemActive(link, location.pathname)
                const Icon = link.icon
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all min-h-[44px] ${
                      isActive
                        ? 'bg-surface-hover text-foreground font-semibold'
                        : 'text-muted hover:bg-surface-hover hover:text-foreground'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-primary-text' : 'text-muted'}`} aria-hidden="true" />
                    <span>{link.label}</span>
                  </Link>
                )
              })}

              {user ? (
                <div className="mt-2 pt-2 border-t border-border/70 flex flex-col gap-1">
                  <Link
                    to="/career/documents"
                    className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium text-muted hover:bg-surface-hover hover:text-foreground transition-all min-h-[44px]"
                  >
                    <FolderOpen className="h-4 w-4 text-muted shrink-0" aria-hidden="true" />
                    <span>Documents</span>
                  </Link>
                  <Link
                    to="/profile"
                    className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium text-muted hover:bg-surface-hover hover:text-foreground transition-all min-h-[44px]"
                  >
                    <User className="h-4 w-4 text-muted shrink-0" aria-hidden="true" />
                    <span>Account Profile</span>
                  </Link>
                  <Link
                    to="/settings"
                    className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium text-muted hover:bg-surface-hover hover:text-foreground transition-all min-h-[44px]"
                  >
                    <Settings className="h-4 w-4 text-muted shrink-0" aria-hidden="true" />
                    <span>Settings</span>
                  </Link>
                  <Link
                    to={isPremium ? '/premium/dashboard' : '/plans'}
                    className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-primary-text hover:bg-primary/10 transition-all min-h-[44px]"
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
                    className="mt-1 flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-error hover:bg-error/10 transition-all min-h-[44px] text-left"
                  >
                    <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              ) : (
                <Link
                  to="/auth"
                  className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground shadow-md min-h-[44px]"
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
