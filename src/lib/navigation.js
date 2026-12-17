import { Home, UserCheck, Sparkles, FileText, Briefcase } from 'lucide-react'

export const MAIN_NAV_ITEMS = [
  {
    id: 'home',
    to: '/career',
    label: 'Home',
    icon: Home,
    matchExact: ['/career'],
    matchPrefixes: [],
  },
  {
    id: 'profile',
    to: '/career/profile',
    label: 'Profile',
    icon: UserCheck,
    matchExact: ['/profile', '/settings'],
    matchPrefixes: ['/career/profile', '/career/documents'],
  },
  {
    id: 'skills',
    to: '/skills',
    label: 'Skills',
    icon: Sparkles,
    matchExact: [],
    matchPrefixes: ['/skills'],
  },
  {
    id: 'resume',
    to: '/resumes',
    label: 'Resume',
    icon: FileText,
    matchExact: ['/templates'],
    matchPrefixes: ['/resumes', '/builder', '/resume-builder', '/normal', '/premium'],
  },
  {
    id: 'jobs',
    to: '/career/jobs',
    label: 'Jobs',
    icon: Briefcase,
    matchExact: [],
    matchPrefixes: ['/career/jobs', '/career/interviews', '/career/assistant'],
  },
]

export const GUEST_NAV_ITEMS = [
  { id: 'guest-home', to: '/', label: 'Home', matchExact: ['/'], matchPrefixes: [] },
  { id: 'guest-templates', to: '/templates', label: 'Templates', matchExact: ['/templates'], matchPrefixes: [] },
  { id: 'guest-plans', to: '/plans', label: 'Plans', matchExact: ['/plans', '/pricing'], matchPrefixes: [] },
]

export const SECTION_CHANGE_EVENT = 'resumepro:section-change'

export function notifySectionChange(detail = null) {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return
  try {
    window.dispatchEvent(new CustomEvent(SECTION_CHANGE_EVENT, { detail }))
  } catch {
    // ignore event dispatch errors in restricted environments
  }
}

export function isNavItemActive(item, pathname) {
  if (!item || !pathname) return false
  if (item.matchExact?.includes(pathname)) return true
  return Boolean(item.matchPrefixes?.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)))
}
