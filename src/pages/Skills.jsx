import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Sparkles,
  UserCheck,
  FileText,
  Search,
  Info,
  AlertTriangle,
  ArrowRight,
  Layers,
} from 'lucide-react'
import { PageShell, PageHeader } from '../components/layout/PageShell.jsx'
import {
  Button,
  Badge,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Input,
  PageSkeleton,
  EmptyState,
  ErrorState,
} from '../components/ui/index.jsx'
import { apiGetCareerProfile } from '../lib/apiCareer.js'
import { apiGetMyResumes } from '../lib/apiResume.js'
import { collectSavedSkills, filterSkillGroups } from '../lib/skills/skillsHelpers.js'
import { useAuth } from '../lib/authStore.js'
import { useSeo } from '../lib/seo.js'

export default function Skills() {
  useSeo({
    title: 'Skills | Resume PRO',
    description: 'Review the saved skills from your Career Profile and resumes in one organized workspace.',
  })

  const navigate = useNavigate()
  const { token } = useAuth()

  const [profile, setProfile] = useState(null)
  const [resumes, setResumes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [profileWarning, setProfileWarning] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')

  const loadSkillsData = useCallback(async () => {
    if (!token) {
      navigate('/auth')
      return
    }
    setLoading(true)
    setError('')
    setProfileWarning('')

    try {
      const [profileOutcome, resumesOutcome] = await Promise.allSettled([
        apiGetCareerProfile(),
        apiGetMyResumes({ token }),
      ])

      const authError =
        (profileOutcome.status === 'rejected' && profileOutcome.reason?.status === 401) ||
        (resumesOutcome.status === 'rejected' && resumesOutcome.reason?.status === 401)

      if (authError) {
        navigate('/auth')
        return
      }

      if (profileOutcome.status === 'rejected' && resumesOutcome.status === 'rejected') {
        setError(
          resumesOutcome.reason?.message ||
            profileOutcome.reason?.message ||
            'Unable to load your saved skills right now.',
        )
        return
      }

      if (profileOutcome.status === 'fulfilled') {
        setProfile(profileOutcome.value?.profile || null)
        if (profileOutcome.value?.migrationRequired) {
          setProfileWarning(
            'Career Profile cloud persistence is not enabled yet. Showing any skills saved in your resumes.',
          )
        }
      } else {
        setProfile(null)
        setProfileWarning(
          profileOutcome.reason?.message ||
            'Career Profile could not be loaded. Showing skills saved in your resumes.',
        )
      }

      if (resumesOutcome.status === 'fulfilled') {
        setResumes(Array.isArray(resumesOutcome.value) ? resumesOutcome.value : [])
      } else {
        setResumes([])
        setProfileWarning((prev) =>
          prev ||
          resumesOutcome.reason?.message ||
          'Resumes could not be loaded. Showing skills saved in your Career Profile.',
        )
      }
    } finally {
      setLoading(false)
    }
  }, [token, navigate])

  useEffect(() => {
    loadSkillsData()
  }, [loadSkillsData])

  const summary = useMemo(
    () => collectSavedSkills({ profile, resumes }),
    [profile, resumes],
  )

  useEffect(() => {
    if (
      selectedCategory !== 'all' &&
      !summary.groups.some((g) => g.category.toLowerCase() === selectedCategory.toLowerCase())
    ) {
      setSelectedCategory('all')
    }
  }, [summary.groups, selectedCategory])

  const filteredGroups = useMemo(
    () =>
      filterSkillGroups(summary.groups, {
        category: selectedCategory,
        query: searchQuery,
      }),
    [summary.groups, selectedCategory, searchQuery],
  )

  return (
    <PageShell>
      <PageHeader
        eyebrow="Skills"
        title="Skills Overview"
        description="Review all skills saved in your Career Profile and resumes in one place."
        primaryAction={
          <Button asChild size="default" className="w-full sm:w-auto">
            <Link to="/career/profile">
              Manage Skills in Profile
              <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        }
      />

      {profileWarning && !loading && !error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3 text-xs sm:text-sm text-foreground"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <p>{profileWarning}</p>
        </div>
      )}

      {loading ? (
        <PageSkeleton cards={3} rows={2} />
      ) : error ? (
        <ErrorState
          title="Could not load skills"
          message={error}
          onRetry={loadSkillsData}
        />
      ) : summary.totalUniqueSkills === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No skills saved yet"
          description="Add your skills to your Career Profile or inside a resume so you can review and organize them here."
          action={
            <Button asChild>
              <Link to="/career/profile">
                <UserCheck className="mr-2 h-4 w-4" aria-hidden="true" />
                Add Skills in Profile
              </Link>
            </Button>
          }
          secondaryAction={
            <Button asChild variant="outline">
              <Link to="/resumes">
                <FileText className="mr-2 h-4 w-4" aria-hidden="true" />
                Open Resume Studio
              </Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Honest Saved Inventory Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Saved Unique Skills</CardDescription>
                <CardTitle className="text-2xl sm:text-3xl font-extrabold">
                  {summary.totalUniqueSkills}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted">
                  Combined from your Career Profile and saved resumes
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>In Career Profile</CardDescription>
                <CardTitle className="text-2xl sm:text-3xl font-extrabold">
                  {summary.profileSkillCount}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted">
                  Self-reported skills saved in your master profile
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Skill Categories</CardDescription>
                <CardTitle className="text-2xl sm:text-3xl font-extrabold">
                  {summary.categoryCount}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted">
                  {summary.targetRoles.length > 0
                    ? `Target roles: ${summary.targetRoles.join(', ')}`
                    : 'No target roles set in Profile yet'}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Phase 2 Roadmap Note (No fake scores/gaps) */}
          <div
            role="note"
            className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4 text-sm shadow-card"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary-text" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold text-foreground">
                Skill assessments are planned for a future phase
              </p>
              <p className="text-xs sm:text-sm text-muted leading-relaxed">
                This foundation view displays only the skills you have saved in your Career Profile and resumes. Interactive skill checks and assessments will be added in a future phase.
              </p>
            </div>
          </div>

          {/* Search & Category Filter */}
          <Card>
            <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <CardTitle className="text-lg">Saved Skill Inventory</CardTitle>
                <CardDescription>
                  Filter by category or search across your saved skills.
                </CardDescription>
              </div>
              <div className="w-full sm:w-72 relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search saved skills..."
                  aria-label="Search saved skills"
                  className="pl-10"
                />
              </div>
            </CardHeader>

            <CardContent className="space-y-5">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter skills by category">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  aria-pressed={selectedCategory === 'all'}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                    selectedCategory === 'all'
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-surface text-muted border-border hover:text-foreground hover:bg-surface-hover'
                  }`}
                >
                  All Categories ({summary.groups.length})
                </button>
                {summary.groups.map((group) => {
                  const active = selectedCategory.toLowerCase() === group.category.toLowerCase()
                  return (
                    <button
                      key={group.category}
                      type="button"
                      onClick={() => setSelectedCategory(group.category)}
                      aria-pressed={active}
                      className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                        active
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-surface text-muted border-border hover:text-foreground hover:bg-surface-hover'
                      }`}
                    >
                      {group.category} ({group.items.length})
                    </button>
                  )
                })}
              </div>

              {filteredGroups.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-8 text-center">
                  <p className="text-sm font-medium text-foreground">No matching skills</p>
                  <p className="mt-1 text-xs text-muted">
                    Try clearing your search or switching back to all categories.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredGroups.map((group) => (
                    <section
                      key={group.category}
                      className="rounded-2xl border border-border bg-surface/60 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Layers className="h-4 w-4 text-primary-text" aria-hidden="true" />
                          <h2 className="text-sm font-bold text-foreground">{group.category}</h2>
                        </div>
                        <Badge variant="default" size="sm">
                          {group.items.length} {group.items.length === 1 ? 'skill' : 'skills'}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {group.items.map((item) => {
                          const hasResumes = item.resumeTitles.length > 0
                          const sourceBadge =
                            item.inProfile && hasResumes
                              ? 'Profile & Resume'
                              : item.inProfile
                                ? 'Profile'
                                : 'Resume'
                          const sourceLabel = item.inProfile
                            ? hasResumes
                              ? `Saved in Profile & ${item.resumeTitles.join(', ')}`
                              : 'Saved in Career Profile'
                            : `Saved in Resume: ${item.resumeTitles.join(', ')}`

                          return (
                            <span
                              key={`${group.category}-${item.name}`}
                              title={sourceLabel}
                              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-elevation-1"
                            >
                              <span>{item.name}</span>
                              {(item.level || (item.yearsOfExperience !== null && item.yearsOfExperience !== undefined)) && (
                                <span className="rounded-md bg-surface-elevated px-1.5 py-0.5 text-[10px] capitalize text-muted">
                                  {item.level || 'Experience'}
                                  {item.yearsOfExperience !== null && item.yearsOfExperience !== undefined
                                    ? ` · ${item.yearsOfExperience}y`
                                    : ''}
                                </span>
                              )}
                              <span className="text-[11px] text-muted">{sourceBadge}</span>
                            </span>
                          )
                        })}
                      </div>
                    </section>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </PageShell>
  )
}
