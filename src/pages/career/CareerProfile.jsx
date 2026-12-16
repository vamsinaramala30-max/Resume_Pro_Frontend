import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  UserCheck,
  Save,
  Plus,
  Trash2,
  FileText,
  Upload,
  Sparkles,
  Briefcase,
  GraduationCap,
  Lightbulb,
  Brain,
  Award,
  Link2,
  Compass,
  FolderOpen,
  Settings,
  User,
  Info,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { PageShell, SectionTabs } from '../../components/layout/PageShell.jsx';
import CareerWorkspaceNav from '../../components/career/CareerWorkspaceNav.jsx';
import ReviewProfileImportModal from '../../components/career/ReviewProfileImportModal.jsx';
import TagInput from '../../components/resume/TagInput.jsx';
import {
  Button,
  Badge,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Input,
  Textarea,
  Select,
  FormField,
  PageSkeleton,
  ErrorState,
} from '../../components/ui/index.jsx';
import {
  apiGetCareerProfile,
  apiSaveCareerProfile,
} from '../../lib/apiCareer.js';
import {
  apiGetAssessmentCatalog,
  apiAddAssessmentSkills,
  EDUCATION_LEVEL_OPTIONS,
  EXPERIENCE_LEVEL_OPTIONS,
} from '../../lib/apiAssessment.js';
import { apiGetMyResumes } from '../../lib/apiResume.js';
import { classifyClientSkillEvidence, normalizeSkillToken } from '../../lib/skills/skillEvidenceClient.js';
import {
  createResumeFromCareerProfile,
  buildProfileCompletionSummary,
} from '../../lib/career/careerHelpers.js';
import {
  newExperienceItem,
  newEducationItem,
  newProjectItem,
  newCertificationItem,
  newAchievementItem,
  newLanguageItem,
  makeId,
} from '../../lib/resume/schemaV2.js';
import { useAuth } from '../../lib/authStore.js';
import { useToasts } from '../../lib/toastStore.js';
import { useSeo } from '../../lib/seo.js';

const PROFILE_SUBTABS = [
  { to: '/career/profile', label: 'Career Profile', icon: UserCheck, exact: true },
  { to: '/profile', label: 'Account & Avatar', icon: User, exact: true },
  { to: '/career/documents', label: 'Documents', icon: FolderOpen },
  { to: '/settings', label: 'Settings', icon: Settings, exact: true },
];

const EMPLOYMENT_TYPES = [
  '',
  'Full-time',
  'Part-time',
  'Internship',
  'Contract',
  'Freelance',
  'Apprenticeship',
];

const SKILL_LEVEL_OPTIONS = [
  { value: '', label: 'Level (optional)' },
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
  { value: 'expert', label: 'Expert' },
];

const WORK_MODE_OPTIONS = [
  { value: 'unspecified', label: 'No preference specified' },
  { value: 'remote', label: 'Remote' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'onsite', label: 'On-site' },
  { value: 'flexible', label: 'Flexible' },
];

function isValidOptionalWebUrl(val) {
  const s = String(val ?? '').trim();
  if (!s) return true;
  if (/[\s\u0000-\u001F\u007F]/.test(s)) return false;
  if (/^(javascript|data|vbscript|file):/i.test(s)) return false;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^https?:\/\//i.test(s)) {
    return false;
  }
  const withScheme = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    const parsed = new URL(withScheme);
    if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) return false;
    if (!/^https?:\/\//i.test(s) && !parsed.hostname.includes('.')) return false;
    return true;
  } catch {
    return false;
  }
}

function validateProfileBeforeSave(profile) {
  const errors = {};
  if (
    profile.yearsExperience !== null &&
    profile.yearsExperience !== undefined &&
    profile.yearsExperience !== ''
  ) {
    const yrs = Number(profile.yearsExperience);
    if (!Number.isInteger(yrs) || yrs < 0 || yrs > 60) {
      errors.yearsExperience = 'Years of experience must be a whole number between 0 and 60.';
    }
  }
  for (const field of ['website', 'linkedin', 'github']) {
    if (!isValidOptionalWebUrl(profile[field])) {
      errors[field] = 'Please enter a valid web URL (http:// or https://).';
    }
  }
  (profile.links || []).forEach((lnk, idx) => {
    if (!isValidOptionalWebUrl(lnk?.url)) {
      errors[`linkUrl_${idx}`] = 'Please enter a valid web URL (http:// or https://).';
    }
  });
  (profile.projects || []).forEach((proj, idx) => {
    if (!isValidOptionalWebUrl(proj?.url)) {
      errors[`projectUrl_${idx}`] = 'Please enter a valid web URL (http:// or https://).';
    }
    if (!isValidOptionalWebUrl(proj?.repoUrl)) {
      errors[`projectRepo_${idx}`] = 'Please enter a valid GitHub URL (http:// or https://).';
    }
  });
  (profile.certifications || []).forEach((cert, idx) => {
    if (!isValidOptionalWebUrl(cert?.credentialUrl)) {
      errors[`certUrl_${idx}`] = 'Please enter a valid credential URL (http:// or https://).';
    }
  });
  (profile.skills || []).forEach((grp, grpIdx) => {
    (grp.entries || []).forEach((entry, entryIdx) => {
      if (
        entry?.yearsOfExperience !== null &&
        entry?.yearsOfExperience !== undefined &&
        entry?.yearsOfExperience !== ''
      ) {
        const yrs = Number(entry.yearsOfExperience);
        if (!Number.isFinite(yrs) || yrs < 0 || yrs > 60) {
          errors[`skillYears_${grpIdx}_${entryIdx}`] = 'Skill years must be between 0 and 60.';
        }
      }
    });
  });
  return errors;
}

export default function CareerProfile() {
  useSeo({
    title: 'Unified Career Profile | Resume PRO',
    description: 'Manage your central career profile for experience, education, skills, projects, certifications, and preferences.',
  });

  const navigate = useNavigate();
  const { user, token } = useAuth();
  const { addToast } = useToasts();

  const [profile, setProfile] = useState(null);
  const [account, setAccount] = useState({ fullName: '', email: '', avatar: null });
  const [hasSavedProfile, setHasSavedProfile] = useState(false);
  const [legacyDefaults, setLegacyDefaults] = useState({ hasLegacyData: false });
  const [migrationRequired, setMigrationRequired] = useState(false);
  const [migration007Required, setMigration007Required] = useState(false);
  const [resumes, setResumes] = useState([]);
  const [skillEvidence, setSkillEvidence] = useState(null);
  const [assessmentResults, setAssessmentResults] = useState([]);
  const [catalogSkills, setCatalogSkills] = useState([]);
  const [selectedCatalogSkillId, setSelectedCatalogSkillId] = useState('');
  const [addingSkillToQueue, setAddingSkillToQueue] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState('');
  const [error, setError] = useState('');
  const [validationErrors, setValidationErrors] = useState({});
  const [importModalOpen, setImportModalOpen] = useState(false);

  const loadAll = useCallback(async () => {
    if (!token) {
      navigate('/auth');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [profRes, resList, catalogRes] = await Promise.all([
        apiGetCareerProfile(),
        apiGetMyResumes({ token }).catch(() => []),
        apiGetAssessmentCatalog().catch(() => ({ skills: [] })),
      ]);
      setProfile(profRes.profile);
      setAccount(profRes.account || { fullName: user?.name || '', email: user?.email || '' });
      setHasSavedProfile(Boolean(profRes.hasSavedProfile));
      setLegacyDefaults(profRes.legacyDefaults || { hasLegacyData: false });
      setMigrationRequired(Boolean(profRes.migrationRequired));
      setMigration007Required(Boolean(profRes.migration007Required));
      setSkillEvidence(profRes.skillEvidence || null);
      setAssessmentResults(Array.isArray(profRes.assessmentResults) ? profRes.assessmentResults : []);
      setCatalogSkills(Array.isArray(catalogRes?.skills) ? catalogRes.skills : []);
      setResumes(Array.isArray(resList) ? resList : []);
      setIsDirty(false);
      setValidationErrors({});
    } catch (err) {
      if (err?.status === 401) navigate('/auth');
      else setError(err?.message || 'Unable to load Career Profile.');
    } finally {
      setLoading(false);
    }
  }, [token, navigate, user?.name, user?.email]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const updateProfile = (updater) => {
    setProfile((prev) => (typeof updater === 'function' ? updater(prev) : updater));
    setIsDirty(true);
  };

  const completeness = useMemo(
    () => buildProfileCompletionSummary(profile || {}),
    [profile]
  );

  const clientSkillClassification = useMemo(
    () =>
      classifyClientSkillEvidence({
        profile,
        assessmentResults,
        catalog: catalogSkills,
        backendSkillEvidence: skillEvidence,
      }),
    [profile, assessmentResults, catalogSkills, skillEvidence]
  );

  const handleQueueCatalogSkill = async () => {
    if (!selectedCatalogSkillId) return;
    setAddingSkillToQueue(true);
    try {
      await apiAddAssessmentSkills({
        skillIds: [selectedCatalogSkillId],
        targetDifficulty: 'comprehensive',
        syncToCareerProfile: true,
      });
      setSelectedCatalogSkillId('');
      await loadAll();
      addToast(
        'success',
        'Skill Added (Pending Assessment)',
        'Skill added as Pending Assessment. Complete and pass its assessment to mark it Assessed.'
      );
    } catch (err) {
      addToast('error', 'Unable to Add Skill', err?.message || 'Could not queue assessment skill.');
    } finally {
      setAddingSkillToQueue(false);
    }
  };

  const persistProfile = async (candidateProfile, successMessage = 'Your Career Profile has been saved.') => {
    const errs = validateProfileBeforeSave(candidateProfile);
    if (Object.keys(errs).length > 0) {
      setValidationErrors(errs);
      addToast('error', 'Check Profile Fields', 'Please resolve the highlighted validation errors.');
      return false;
    }
    setValidationErrors({});
    setSaving(true);
    try {
      const res = await apiSaveCareerProfile(candidateProfile);
      setProfile(res.profile);
      if (res.skillEvidence) setSkillEvidence(res.skillEvidence);
      if (res.assessmentResults) setAssessmentResults(res.assessmentResults);
      setHasSavedProfile(true);
      setMigration007Required(Boolean(res.migration007Required));
      setIsDirty(false);
      setLastSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      const hasExtendedPrefs =
        (candidateProfile.careerInterests?.length || 0) > 0 ||
        (candidateProfile.preferredLocations?.length || 0) > 0 ||
        (candidateProfile.workMode && candidateProfile.workMode !== 'unspecified');
      if (res.migration007Required && hasExtendedPrefs) {
        addToast(
          'info',
          'Core Profile Saved — Migration 007 Needed for Preferences',
          'Core sections saved. Run 007_phase2_unified_career_profile.sql in Supabase to persist Career Interests, Preferred Locations, and Work Mode.'
        );
      } else {
        addToast('success', 'Career Profile Saved', successMessage);
      }
      return true;
    } catch (err) {
      addToast('error', 'Save Failed', err?.message || 'Unable to save Career Profile.');
      throw err;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!profile) return;
    try {
      await persistProfile(profile);
    } catch {
      // Toast already displayed
    }
  };

  const handleCreateResumeFromProfile = async () => {
    if (!profile) return;
    try {
      const gate = await apiGetAssessmentGate();
      if (gate && !gate.unlocked) {
        navigate(gate.redirectTo || (gate.onboardingCompleted ? '/skills' : '/skills/onboarding'));
        return;
      }
    } catch {
      // Allow fallback to /builder where blocking gate and API validation enforce rules
    }
    const payload = createResumeFromCareerProfile(profile, user, 'ats');
    navigate('/builder', {
      state: {
        importedPayload: payload,
        importedTitle: profile.headline ? `${account.fullName || user?.name || 'My'} — ${profile.headline}` : 'Career Profile Resume',
      },
    });
  };

  const updateArrayItem = (field, index, patch) => {
    updateProfile((prev) => ({
      ...prev,
      [field]: (prev[field] || []).map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  };

  const removeArrayItem = (field, index) => {
    updateProfile((prev) => ({
      ...prev,
      [field]: (prev[field] || []).filter((_, i) => i !== index),
    }));
  };

  const syncSkillGroupWithEntries = (groupIndex, nextEntries) => {
    const cleaned = [];
    const seen = new Set();
    for (const entry of nextEntries) {
      const name = String(entry?.name || '').trim();
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      cleaned.push({
        name,
        level: entry?.level || '',
        yearsOfExperience:
          entry?.yearsOfExperience !== null && entry?.yearsOfExperience !== undefined && entry?.yearsOfExperience !== ''
            ? Number(entry.yearsOfExperience)
            : null,
      });
    }
    updateArrayItem('skills', groupIndex, {
      entries: cleaned,
      items: cleaned.map((e) => e.name),
    });
  };

  return (
    <PageShell maxWidth="max-w-6xl">
      <CareerWorkspaceNav
        migrationRequired={migrationRequired}
        eyebrow="Unified Career Profile"
        title="Master Career Profile"
        description="Maintain your central career information in one place and reuse selected entries across independent resumes."
        primaryAction={
          <Button
            type="button"
            onClick={handleSave}
            isLoading={saving}
            disabled={!profile || loading}
            className="w-full sm:w-auto"
          >
            <Save className="mr-2 h-4 w-4" aria-hidden="true" />
            Save Career Profile
          </Button>
        }
      />

      <SectionTabs items={PROFILE_SUBTABS} ariaLabel="Profile & Account Navigation" />

      {loading ? (
        <PageSkeleton cards={3} rows={2} />
      ) : error ? (
        <ErrorState title="Could not load Career Profile" message={error} onRetry={loadAll} />
      ) : profile ? (
        <form onSubmit={handleSave} className="space-y-6">
          {/* Status, Completeness & Actions */}
          <Card>
            <CardContent className="pt-6 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={isDirty ? 'amber' : hasSavedProfile ? 'emerald' : 'default'} size="sm">
                      {isDirty
                        ? 'Unsaved changes'
                        : lastSavedAt
                          ? `Saved at ${lastSavedAt}`
                          : hasSavedProfile
                            ? 'Saved in Career Profile'
                            : 'Draft (not saved yet)'}
                    </Badge>
                    <Badge variant="default" size="sm">
                      {completeness.completed} of {completeness.total} core sections filled
                    </Badge>
                    <Badge variant="outline" size="sm">
                      {completeness.completedAll} of {completeness.totalAll} total sections
                    </Badge>
                  </div>
                  <p className="text-xs text-muted">
                    Information here is user-provided and never modifies your existing tailored resumes automatically.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setImportModalOpen(true)}
                  >
                    <Upload className="mr-1.5 h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
                    Import &amp; Review
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleCreateResumeFromProfile}
                  >
                    <Sparkles className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    Create Resume from Profile
                  </Button>
                </div>
              </div>

              {!hasSavedProfile && legacyDefaults?.hasLegacyData && (
                <div role="note" className="flex items-start gap-3 rounded-xl border border-info/30 bg-info/10 px-4 py-3 text-xs text-foreground">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" aria-hidden="true" />
                  <div>
                    <span className="font-bold">Legacy account defaults shown as starting values:</span>{' '}
                    Headline, summary, phone, or location from your account record were pre-filled for convenience. Click <strong>Save Career Profile</strong> to store them, or use <strong>Import &amp; Review</strong> to select specific fields.
                  </div>
                </div>
              )}

              {/* Honest Section Completeness Checklist */}
              <div className="rounded-2xl border border-border bg-surface/60 p-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-foreground">Section Completeness Guidance</span>
                  <span className="text-muted">
                    {completeness.missing.length === 0
                      ? 'All 7 core sections filled'
                      : `${completeness.missing.length} core section${completeness.missing.length === 1 ? '' : 's'} incomplete`}
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {completeness.sections.map((sec) => (
                    <a
                      key={sec.key}
                      href={`#section-${sec.key}`}
                      className="flex items-start gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs hover:border-primary/40 transition-colors"
                    >
                      {sec.done ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <div className="font-semibold text-foreground truncate">
                          {sec.label}
                          {sec.optional && <span className="ml-1 text-[10px] font-normal text-muted">(Optional)</span>}
                        </div>
                        {!sec.done && <div className="text-[11px] text-muted line-clamp-1">{sec.hint}</div>}
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 1. Personal & Contact Information */}
          <Card id="section-contact">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <User className="h-4 w-4 text-primary-text" aria-hidden="true" />
                1. Personal &amp; Contact Information
              </CardTitle>
              <CardDescription>
                Account identity comes from your Account Profile; career contact details and links are saved to your Career Profile.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4 rounded-2xl border border-border bg-surface/60 p-4">
                <FormField label="Full Name (Account-managed)">
                  <Input value={account.fullName || user?.name || ''} readOnly disabled aria-label="Account full name (read-only)" />
                </FormField>
                <FormField
                  label="Account Email (Read-only)"
                  hint="Update name or avatar from Account & Avatar."
                >
                  <div className="flex items-center gap-2">
                    <Input value={account.email || user?.email || ''} readOnly disabled aria-label="Account email (read-only)" />
                    <Link to="/profile" className="text-xs font-bold text-primary-text hover:underline shrink-0">
                      Edit Account
                    </Link>
                  </div>
                </FormField>
              </div>

              <div id="section-headline" className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <FormField label="Professional Headline">
                  <Input
                    value={profile.headline}
                    onChange={(e) => updateProfile({ ...profile, headline: e.target.value })}
                    placeholder="e.g. Senior Full-Stack Engineer"
                  />
                </FormField>
                <FormField label="Phone">
                  <Input
                    value={profile.phone}
                    onChange={(e) => updateProfile({ ...profile, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                  />
                </FormField>
                <FormField label="Location">
                  <Input
                    value={profile.location}
                    onChange={(e) => updateProfile({ ...profile, location: e.target.value })}
                    placeholder="City, Country"
                  />
                </FormField>
                <FormField label="Portfolio / Website" error={validationErrors.website}>
                  <Input
                    value={profile.website}
                    onChange={(e) => updateProfile({ ...profile, website: e.target.value })}
                    placeholder="https://..."
                  />
                </FormField>
                <FormField label="LinkedIn URL" error={validationErrors.linkedin}>
                  <Input
                    value={profile.linkedin}
                    onChange={(e) => updateProfile({ ...profile, linkedin: e.target.value })}
                    placeholder="https://linkedin.com/in/..."
                  />
                </FormField>
                <FormField label="GitHub URL" error={validationErrors.github}>
                  <Input
                    value={profile.github}
                    onChange={(e) => updateProfile({ ...profile, github: e.target.value })}
                    placeholder="https://github.com/..."
                  />
                </FormField>
              </div>

              {/* Additional Links */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                    <Link2 className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
                    Additional Links
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      updateProfile({
                        ...profile,
                        links: [...(profile.links || []), { id: makeId(), label: '', url: '' }],
                      })
                    }
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" /> Add Link
                  </Button>
                </div>
                {(profile.links || []).map((lnk, idx) => (
                  <div key={lnk.id || idx} className="space-y-1">
                    <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr_auto] gap-2 items-center">
                      <Input
                        value={lnk.label}
                        onChange={(e) => updateArrayItem('links', idx, { label: e.target.value })}
                        placeholder="Label (e.g. Kaggle)"
                        aria-label={`Link ${idx + 1} label`}
                      />
                      <Input
                        value={lnk.url}
                        onChange={(e) => updateArrayItem('links', idx, { url: e.target.value })}
                        placeholder="https://..."
                        aria-label={`Link ${idx + 1} URL`}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeArrayItem('links', idx)}
                        aria-label="Remove link"
                        className="text-error hover:bg-error/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    {validationErrors[`linkUrl_${idx}`] && (
                      <p className="text-xs font-medium text-error">{validationErrors[`linkUrl_${idx}`]}</p>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* 2. Professional Summary */}
          <Card id="section-summary">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary-text" aria-hidden="true" />
                2. Professional Summary
              </CardTitle>
              <CardDescription>
                Describe your background, total years of experience, and areas of focus.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField label="Career Summary">
                <Textarea
                  rows={4}
                  value={profile.summary}
                  onChange={(e) => updateProfile({ ...profile, summary: e.target.value })}
                  placeholder="Summarize your experience, strengths, and career direction..."
                />
              </FormField>

              <FormField label="Career Objective">
                <Textarea
                  rows={2}
                  value={profile.careerObjective || ''}
                  onChange={(e) => updateProfile({ ...profile, careerObjective: e.target.value })}
                  placeholder="Describe your target impact, next role focus, and domains you want to grow in..."
                />
              </FormField>

              <div className="grid sm:grid-cols-3 gap-4">
                <FormField label="Primary Target Role">
                  <Input
                    value={profile.primaryTargetRole || ''}
                    onChange={(e) => updateProfile({ ...profile, primaryTargetRole: e.target.value })}
                    placeholder="e.g. Full-Stack Engineer"
                  />
                </FormField>
                <FormField label="Education Level">
                  <Select
                    value={profile.educationLevel || ''}
                    onChange={(e) => updateProfile({ ...profile, educationLevel: e.target.value })}
                  >
                    <option value="">Select education level...</option>
                    {EDUCATION_LEVEL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Experience Level">
                  <Select
                    value={profile.experienceLevel || ''}
                    onChange={(e) => updateProfile({ ...profile, experienceLevel: e.target.value })}
                  >
                    <option value="">Select experience level...</option>
                    {EXPERIENCE_LEVEL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <FormField label="Years of Experience" error={validationErrors.yearsExperience}>
                  <Input
                    type="number"
                    min={0}
                    max={60}
                    step={1}
                    value={profile.yearsExperience ?? ''}
                    onChange={(e) =>
                      updateProfile({
                        ...profile,
                        yearsExperience: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    placeholder="e.g. 4"
                  />
                </FormField>
                <div className="sm:col-span-2">
                  <FormField label="Target Job Roles">
                    <TagInput
                      values={profile.targetRoles || []}
                      onChange={(targetRoles) => updateProfile({ ...profile, targetRoles })}
                      placeholder="Type a role and press Enter (e.g. Backend Engineer)"
                      ariaLabel="Target job roles"
                    />
                  </FormField>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 3. Work Experience */}
          <Card id="section-experience">
            <CardHeader className="sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-primary-text" aria-hidden="true" />
                  3. Work Experience ({profile.experience?.length || 0})
                </CardTitle>
                <CardDescription>
                  Add full-time roles, internships, contracts, responsibilities, and measurable outcomes.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  updateProfile({
                    ...profile,
                    experience: [...(profile.experience || []), { ...newExperienceItem(), achievements: [] }],
                  })
                }
              >
                <Plus className="mr-1.5 h-3.5 w-3.5 text-primary-text" /> Add Role
              </Button>
            </CardHeader>
            <CardContent>
              {(profile.experience || []).length === 0 ? (
                <p className="text-xs text-muted border border-dashed border-border rounded-2xl p-6 text-center">
                  No work experience entries added yet. Click <strong>Add Role</strong> to record employment or internships.
                </p>
              ) : (
                <div className="space-y-4">
                  {profile.experience.map((exp, idx) => (
                    <div key={exp.id || idx} className="rounded-2xl border border-border bg-surface/70 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-primary-text">Experience #{idx + 1}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeArrayItem('experience', idx)}
                          aria-label={`Delete experience entry ${idx + 1}`}
                          className="h-8 w-8 text-error hover:bg-error/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>

                      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <FormField label="Job Title">
                          <Input
                            value={exp.role || ''}
                            onChange={(e) => updateArrayItem('experience', idx, { role: e.target.value })}
                            placeholder="e.g. Software Engineer"
                          />
                        </FormField>
                        <FormField label="Company">
                          <Input
                            value={exp.company || ''}
                            onChange={(e) => updateArrayItem('experience', idx, { company: e.target.value })}
                            placeholder="Company name"
                          />
                        </FormField>
                        <FormField label="Employment Type">
                          <Select
                            value={exp.employmentType || ''}
                            onChange={(e) => updateArrayItem('experience', idx, { employmentType: e.target.value })}
                          >
                            {EMPLOYMENT_TYPES.map((t) => (
                              <option key={t || 'none'} value={t}>
                                {t || 'Select type (optional)'}
                              </option>
                            ))}
                          </Select>
                        </FormField>
                        <FormField label="Location">
                          <Input
                            value={exp.location || ''}
                            onChange={(e) => updateArrayItem('experience', idx, { location: e.target.value })}
                            placeholder="City or Remote"
                          />
                        </FormField>
                        <FormField label="Start Date">
                          <Input
                            value={exp.startDate || ''}
                            onChange={(e) => updateArrayItem('experience', idx, { startDate: e.target.value })}
                            placeholder="e.g. Jan 2022"
                          />
                        </FormField>
                        <FormField label="End Date">
                          <div className="flex items-center gap-2">
                            <Input
                              value={exp.current ? 'Present' : exp.endDate || ''}
                              disabled={Boolean(exp.current)}
                              onChange={(e) => updateArrayItem('experience', idx, { endDate: e.target.value })}
                              placeholder="e.g. Dec 2024"
                            />
                            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted shrink-0 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(exp.current)}
                                onChange={(e) => updateArrayItem('experience', idx, { current: e.target.checked })}
                              />
                              Current
                            </label>
                          </div>
                        </FormField>
                      </div>

                      <div className="grid md:grid-cols-2 gap-3">
                        <FormField label="Responsibilities (one per line)">
                          <Textarea
                            rows={3}
                            value={(exp.bullets || []).join('\n')}
                            onChange={(e) =>
                              updateArrayItem('experience', idx, {
                                bullets: e.target.value.split(/\r?\n/).map((s) => s.replace(/^[•\-*]\s*/, '')),
                              })
                            }
                            placeholder="Core responsibilities..."
                          />
                        </FormField>
                        <FormField label="Key Achievements (one per line, optional)">
                          <Textarea
                            rows={3}
                            value={(exp.achievements || []).join('\n')}
                            onChange={(e) =>
                              updateArrayItem('experience', idx, {
                                achievements: e.target.value.split(/\r?\n/).map((s) => s.replace(/^[•\-*]\s*/, '')),
                              })
                            }
                            placeholder="Measurable outcomes or recognitions..."
                          />
                        </FormField>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 4. Education */}
          <Card id="section-education">
            <CardHeader className="sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-primary-text" aria-hidden="true" />
                  4. Education ({profile.education?.length || 0})
                </CardTitle>
                <CardDescription>
                  Record degrees, institutions, dates, optional scores, and coursework.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  updateProfile({ ...profile, education: [...(profile.education || []), newEducationItem()] })
                }
              >
                <Plus className="mr-1.5 h-3.5 w-3.5 text-primary-text" /> Add Education
              </Button>
            </CardHeader>
            <CardContent>
              {(profile.education || []).length === 0 ? (
                <p className="text-xs text-muted border border-dashed border-border rounded-2xl p-6 text-center">
                  No education entries added yet.
                </p>
              ) : (
                <div className="space-y-4">
                  {profile.education.map((ed, idx) => (
                    <div key={ed.id || idx} className="rounded-2xl border border-border bg-surface/70 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-primary-text">Education #{idx + 1}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeArrayItem('education', idx)}
                          aria-label={`Delete education entry ${idx + 1}`}
                          className="h-8 w-8 text-error hover:bg-error/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <FormField label="Institution">
                          <Input
                            value={ed.institution || ''}
                            onChange={(e) => updateArrayItem('education', idx, { institution: e.target.value })}
                            placeholder="University or College"
                          />
                        </FormField>
                        <FormField label="Degree">
                          <Input
                            value={ed.degree || ''}
                            onChange={(e) => updateArrayItem('education', idx, { degree: e.target.value })}
                            placeholder="e.g. B.Tech, M.Sc"
                          />
                        </FormField>
                        <FormField label="Field of Study">
                          <Input
                            value={ed.fieldOfStudy || ''}
                            onChange={(e) => updateArrayItem('education', idx, { fieldOfStudy: e.target.value })}
                            placeholder="e.g. Computer Science"
                          />
                        </FormField>
                        <FormField label="Start Date">
                          <Input
                            value={ed.startDate || ''}
                            onChange={(e) => updateArrayItem('education', idx, { startDate: e.target.value })}
                            placeholder="e.g. 2019"
                          />
                        </FormField>
                        <FormField label="Completion Date">
                          <Input
                            value={ed.endDate || ''}
                            onChange={(e) => updateArrayItem('education', idx, { endDate: e.target.value })}
                            placeholder="e.g. 2023 or Expected 2026"
                          />
                        </FormField>
                        <FormField label="Grade / Score (Optional)">
                          <div className="grid grid-cols-2 gap-2">
                            <Input
                              value={ed.gradeType || ''}
                              onChange={(e) => updateArrayItem('education', idx, { gradeType: e.target.value })}
                              placeholder="CGPA / %"
                              aria-label="Grade scale"
                            />
                            <Input
                              value={ed.gradeValue || ''}
                              onChange={(e) => updateArrayItem('education', idx, { gradeValue: e.target.value })}
                              placeholder="e.g. 8.7/10"
                              aria-label="Grade value"
                            />
                          </div>
                        </FormField>
                      </div>
                      <FormField label="Description / Relevant Coursework (Optional)">
                        <Textarea
                          rows={2}
                          value={ed.coursework || ''}
                          onChange={(e) => updateArrayItem('education', idx, { coursework: e.target.value })}
                          placeholder="Key coursework, thesis, or academic highlights..."
                        />
                      </FormField>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 5. Skills & Verified Assessments */}
          <Card id="section-skills">
            <CardHeader className="sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Brain className="h-4 w-4 text-primary-text" aria-hidden="true" />
                  5. Skills &amp; Assessment Verification
                </CardTitle>
                <CardDescription>
                  User-entered skills stay distinct from verified Skill Assessment results. Passing an assessment verifies skill proficiency only and never infers work experience.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  updateProfile({
                    ...profile,
                    skills: [...(profile.skills || []), { id: makeId(), category: 'Additional Skills', items: [], entries: [] }],
                  })
                }
              >
                <Plus className="mr-1.5 h-3.5 w-3.5 text-primary-text" /> Add Category
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Assessed vs Pending Requirements Panel */}
              <div className="rounded-2xl border border-border bg-surface-elevated p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-foreground">
                      Verified Assessments vs. Pending Requirements
                    </h4>
                    <p className="text-[11px] text-muted mt-0.5">
                      Adding a catalog skill keeps it marked <span className="font-semibold text-foreground">Pending</span> until you pass its assessment.
                    </p>
                  </div>
                  <Link to="/skills" className="text-xs font-bold text-primary hover:underline shrink-0">
                    Open Skill Assessment Hub →
                  </Link>
                </div>

                {catalogSkills.length > 0 && (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Select
                      value={selectedCatalogSkillId}
                      onChange={(e) => setSelectedCatalogSkillId(e.target.value)}
                      aria-label="Add catalog skill for assessment"
                    >
                      <option value="">Add a skill to assess from catalog...</option>
                      {catalogSkills.map((sk) => (
                        <option key={sk.id} value={sk.id}>
                          {sk.name} {sk.categoryName ? `(${sk.categoryName})` : ''}
                        </option>
                      ))}
                    </Select>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      isLoading={addingSkillToQueue}
                      disabled={!selectedCatalogSkillId}
                      onClick={handleQueueCatalogSkill}
                      className="shrink-0"
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" /> Add &amp; Queue Assessment
                    </Button>
                  </div>
                )}

                {clientSkillClassification.assessed.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                      Assessed Skills ({clientSkillClassification.assessed.length}) — Verified via Assessment Engine
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {clientSkillClassification.assessed.map((sk) => (
                        <Link
                          key={sk.skillId || sk.name}
                          to={sk.skillId ? `/skills/assess/${sk.skillId}` : '/skills'}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:border-emerald-500/60 transition"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{sk.name}</span>
                          {sk.bestScorePercent !== null && (
                            <span className="font-black">({sk.bestScorePercent}% • {sk.proficiencyBand || 'Assessed'})</span>
                          )}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {clientSkillClassification.pendingAssessment.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                      Pending / Retake Assessments ({clientSkillClassification.pendingAssessment.length})
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {clientSkillClassification.pendingAssessment.map((sk) => (
                        <Link
                          key={sk.skillId || sk.name}
                          to={sk.skillId ? `/skills/assess/${sk.skillId}` : '/skills'}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-300 hover:border-amber-500/60 transition"
                        >
                          <AlertCircle className="h-3.5 w-3.5" />
                          <span>{sk.name}</span>
                          <span className="text-[10px] font-bold">
                            {sk.isFailedAssessment ? 'Retake Needed →' : 'Assess Now →'}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {(profile.skills || []).map((grp, grpIdx) => {
                const entries =
                  Array.isArray(grp.entries) && grp.entries.length > 0
                    ? grp.entries
                    : (grp.items || []).map((name) => ({ name, level: '', yearsOfExperience: null }));

                return (
                  <div key={grp.id || grpIdx} className="rounded-2xl border border-border bg-surface/70 p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <Input
                        value={grp.category}
                        onChange={(e) => updateArrayItem('skills', grpIdx, { category: e.target.value })}
                        placeholder="Category name"
                        aria-label={`Skill category ${grpIdx + 1}`}
                      />
                      {(profile.skills || []).length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeArrayItem('skills', grpIdx)}
                          aria-label="Remove skill category"
                          className="text-error hover:bg-error/10 shrink-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>

                    <TagInput
                      values={grp.items || []}
                      onChange={(nextItems) => {
                        const metaByKey = new Map(entries.map((e) => [e.name.toLowerCase(), e]));
                        const mergedEntries = nextItems.map((name) => {
                          const existingMeta = metaByKey.get(name.toLowerCase());
                          return existingMeta || { name, level: '', yearsOfExperience: null };
                        });
                        syncSkillGroupWithEntries(grpIdx, mergedEntries);
                      }}
                      placeholder="Type a skill and press Enter (e.g. TypeScript)..."
                      ariaLabel={`Add skills for ${grp.category || `group ${grpIdx + 1}`}`}
                    />

                    {entries.length > 0 && (
                      <div className="space-y-2 pt-1">
                        <p className="text-[11px] font-semibold text-muted">
                          Optional experience level &amp; years for saved skills:
                        </p>
                        <div className="grid sm:grid-cols-2 gap-2">
                          {entries.map((entry, entryIdx) => {
                            const ev = clientSkillClassification.byKey.get(normalizeSkillToken(entry.name));
                            return (
                              <div
                                key={`${grp.id}-${entry.name}`}
                                className="flex flex-wrap sm:flex-nowrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs"
                              >
                                <div className="flex items-center gap-1.5 flex-1 min-w-[90px] truncate">
                                  <span className="font-semibold text-foreground truncate">{entry.name}</span>
                                  {ev?.isAssessed ? (
                                    <span className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400 shrink-0">
                                      Assessed {ev.bestScorePercent ?? ''}%
                                    </span>
                                  ) : ev?.isExperienceSupported ? (
                                    <span className="rounded-md bg-sky-500/15 border border-sky-500/30 px-1.5 py-0.5 text-[10px] font-bold text-sky-400 shrink-0">
                                      Experience
                                    </span>
                                  ) : ev?.isProjectSupported ? (
                                    <span className="rounded-md bg-violet-500/15 border border-violet-500/30 px-1.5 py-0.5 text-[10px] font-bold text-violet-300 shrink-0">
                                      Project
                                    </span>
                                  ) : (
                                    <span className="rounded-md bg-surface-elevated border border-border px-1.5 py-0.5 text-[10px] text-muted shrink-0">
                                      {ev?.isPendingAssessment || ev?.isFailedAssessment ? 'Pending' : 'Self-Reported'}
                                    </span>
                                  )}
                                </div>
                                <select
                                aria-label={`${entry.name} level`}
                                value={entry.level || ''}
                                onChange={(e) => {
                                  const next = entries.map((it, i) =>
                                    i === entryIdx ? { ...it, level: e.target.value } : it
                                  );
                                  syncSkillGroupWithEntries(grpIdx, next);
                                }}
                                className="rounded-lg border border-input bg-surface px-2 py-1 text-xs text-foreground"
                              >
                                {SKILL_LEVEL_OPTIONS.map((opt) => (
                                  <option key={opt.value || 'unset'} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="number"
                                min={0}
                                max={60}
                                step="0.5"
                                placeholder="Yrs"
                                aria-label={`${entry.name} years of experience`}
                                value={entry.yearsOfExperience ?? ''}
                                onChange={(e) => {
                                  const next = entries.map((it, i) =>
                                    i === entryIdx
                                      ? { ...it, yearsOfExperience: e.target.value === '' ? null : Number(e.target.value) }
                                      : it
                                  );
                                  syncSkillGroupWithEntries(grpIdx, next);
                                }}
                                className="w-16 rounded-lg border border-input bg-surface px-2 py-1 text-xs text-foreground"
                              />
                            </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* 6. Projects */}
          <Card id="section-projects">
            <CardHeader className="sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Lightbulb className="h-4 w-4 text-primary-text" aria-hidden="true" />
                  6. Projects ({profile.projects?.length || 0})
                </CardTitle>
                <CardDescription>
                  Showcase practical projects, technologies used, links, and your contributions.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  updateProfile({ ...profile, projects: [...(profile.projects || []), newProjectItem()] })
                }
              >
                <Plus className="mr-1.5 h-3.5 w-3.5 text-primary-text" /> Add Project
              </Button>
            </CardHeader>
            <CardContent>
              {(profile.projects || []).length === 0 ? (
                <p className="text-xs text-muted border border-dashed border-border rounded-2xl p-6 text-center">
                  No projects added yet.
                </p>
              ) : (
                <div className="space-y-4">
                  {profile.projects.map((proj, idx) => (
                    <div key={proj.id || idx} className="rounded-2xl border border-border bg-surface/70 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-primary-text">Project #{idx + 1}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeArrayItem('projects', idx)}
                          aria-label={`Delete project ${idx + 1}`}
                          className="h-8 w-8 text-error hover:bg-error/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <FormField label="Project Name">
                          <Input
                            value={proj.name || ''}
                            onChange={(e) => updateArrayItem('projects', idx, { name: e.target.value })}
                            placeholder="Project title"
                          />
                        </FormField>
                        <FormField label="Your Role">
                          <Input
                            value={proj.role || ''}
                            onChange={(e) => updateArrayItem('projects', idx, { role: e.target.value })}
                            placeholder="e.g. Lead Developer"
                          />
                        </FormField>
                        <FormField label="Project URL" error={validationErrors[`projectUrl_${idx}`]}>
                          <Input
                            value={proj.url || ''}
                            onChange={(e) => updateArrayItem('projects', idx, { url: e.target.value })}
                            placeholder="https://..."
                          />
                        </FormField>
                        <FormField label="GitHub URL" error={validationErrors[`projectRepo_${idx}`]}>
                          <Input
                            value={proj.repoUrl || ''}
                            onChange={(e) => updateArrayItem('projects', idx, { repoUrl: e.target.value })}
                            placeholder="https://github.com/..."
                          />
                        </FormField>
                      </div>
                      <FormField label="Technologies">
                        <TagInput
                          values={proj.techStack || []}
                          onChange={(techStack) => updateArrayItem('projects', idx, { techStack })}
                          placeholder="Add technologies and press Enter..."
                          ariaLabel={`Technologies for project ${idx + 1}`}
                        />
                      </FormField>
                      <div className="grid md:grid-cols-2 gap-3">
                        <FormField label="Description">
                          <Textarea
                            rows={2}
                            value={proj.description || ''}
                            onChange={(e) => updateArrayItem('projects', idx, { description: e.target.value })}
                            placeholder="What the project does and why it matters..."
                          />
                        </FormField>
                        <FormField label="Key Contributions (one per line)">
                          <Textarea
                            rows={2}
                            value={(proj.bullets || []).join('\n')}
                            onChange={(e) =>
                              updateArrayItem('projects', idx, {
                                bullets: e.target.value.split(/\r?\n/).map((s) => s.replace(/^[•\-*]\s*/, '')),
                              })
                            }
                            placeholder="Your specific contributions..."
                          />
                        </FormField>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 7. Certifications */}
          <Card id="section-certifications">
            <CardHeader className="sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Award className="h-4 w-4 text-primary-text" aria-hidden="true" />
                  7. Certifications ({profile.certifications?.length || 0})
                </CardTitle>
                <CardDescription>
                  Add credentials with issuing organization, dates, and optional credential ID or URL.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  updateProfile({
                    ...profile,
                    certifications: [...(profile.certifications || []), { ...newCertificationItem(), credentialId: '' }],
                  })
                }
              >
                <Plus className="mr-1.5 h-3.5 w-3.5 text-primary-text" /> Add Certification
              </Button>
            </CardHeader>
            <CardContent>
              {(profile.certifications || []).length === 0 ? (
                <p className="text-xs text-muted border border-dashed border-border rounded-2xl p-6 text-center">
                  No certifications added yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {profile.certifications.map((cert, idx) => (
                    <div key={cert.id || idx} className="rounded-2xl border border-border bg-surface/70 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-primary-text">Certification #{idx + 1}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeArrayItem('certifications', idx)}
                          aria-label={`Delete certification ${idx + 1}`}
                          className="h-8 w-8 text-error hover:bg-error/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <FormField label="Certification Name">
                          <Input
                            value={cert.name || ''}
                            onChange={(e) => updateArrayItem('certifications', idx, { name: e.target.value })}
                            placeholder="e.g. AWS Certified Developer"
                          />
                        </FormField>
                        <FormField label="Issuing Organization">
                          <Input
                            value={cert.issuer || ''}
                            onChange={(e) => updateArrayItem('certifications', idx, { issuer: e.target.value })}
                            placeholder="e.g. Amazon Web Services"
                          />
                        </FormField>
                        <FormField label="Credential ID (Optional)">
                          <Input
                            value={cert.credentialId || ''}
                            onChange={(e) => updateArrayItem('certifications', idx, { credentialId: e.target.value })}
                            placeholder="e.g. CERT-12345"
                          />
                        </FormField>
                        <FormField label="Issue Date">
                          <Input
                            value={cert.issueDate || ''}
                            onChange={(e) => updateArrayItem('certifications', idx, { issueDate: e.target.value })}
                            placeholder="e.g. May 2025"
                          />
                        </FormField>
                        <FormField label="Expiration Date (Optional)">
                          <Input
                            value={cert.expiryDate || ''}
                            onChange={(e) => updateArrayItem('certifications', idx, { expiryDate: e.target.value })}
                            placeholder="e.g. May 2028"
                          />
                        </FormField>
                        <FormField label="Credential URL (Optional)" error={validationErrors[`certUrl_${idx}`]}>
                          <Input
                            value={cert.credentialUrl || ''}
                            onChange={(e) => updateArrayItem('certifications', idx, { credentialUrl: e.target.value })}
                            placeholder="https://..."
                          />
                        </FormField>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 8. Achievements & Languages */}
          <Card id="section-achievementsLanguages">
            <CardHeader>
              <CardTitle className="text-lg">8. Achievements &amp; Languages</CardTitle>
              <CardDescription>
                Highlight notable awards, publications, or honors alongside spoken languages.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-foreground">Achievements ({profile.achievements?.length || 0})</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      updateProfile({ ...profile, achievements: [...(profile.achievements || []), newAchievementItem()] })
                    }
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" /> Add
                  </Button>
                </div>
                {(profile.achievements || []).length === 0 ? (
                  <p className="text-xs text-muted border border-dashed border-border rounded-xl p-4 text-center">
                    No achievements added yet.
                  </p>
                ) : (
                  profile.achievements.map((ach, idx) => (
                    <div key={ach.id || idx} className="rounded-xl border border-border bg-surface/70 p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <Input
                          value={ach.title || ''}
                          onChange={(e) => updateArrayItem('achievements', idx, { title: e.target.value })}
                          placeholder="Achievement name"
                          aria-label={`Achievement ${idx + 1} name`}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeArrayItem('achievements', idx)}
                          aria-label={`Delete achievement ${idx + 1}`}
                          className="h-9 w-9 text-error hover:bg-error/10 shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          value={ach.issuer || ''}
                          onChange={(e) => updateArrayItem('achievements', idx, { issuer: e.target.value })}
                          placeholder="Organization (optional)"
                        />
                        <Input
                          value={ach.date || ''}
                          onChange={(e) => updateArrayItem('achievements', idx, { date: e.target.value })}
                          placeholder="Date / Year"
                        />
                      </div>
                      <Textarea
                        rows={2}
                        value={ach.description || ''}
                        onChange={(e) => updateArrayItem('achievements', idx, { description: e.target.value })}
                        placeholder="Brief description..."
                      />
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-foreground">Languages ({profile.languages?.length || 0})</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      updateProfile({ ...profile, languages: [...(profile.languages || []), newLanguageItem()] })
                    }
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" /> Add
                  </Button>
                </div>
                {(profile.languages || []).length === 0 ? (
                  <p className="text-xs text-muted border border-dashed border-border rounded-xl p-4 text-center">
                    No languages added yet.
                  </p>
                ) : (
                  profile.languages.map((lang, idx) => (
                    <div key={lang.id || idx} className="rounded-xl border border-border bg-surface/70 p-3 grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] items-center gap-2">
                      <Input
                        value={lang.language || ''}
                        onChange={(e) => updateArrayItem('languages', idx, { language: e.target.value })}
                        placeholder="Language (e.g. English)"
                        aria-label={`Language ${idx + 1}`}
                      />
                      <Input
                        value={lang.proficiency || ''}
                        onChange={(e) => updateArrayItem('languages', idx, { proficiency: e.target.value })}
                        placeholder="Proficiency (e.g. Fluent)"
                        aria-label={`Language ${idx + 1} proficiency`}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeArrayItem('languages', idx)}
                        aria-label={`Delete language ${idx + 1}`}
                        className="h-9 w-9 text-error hover:bg-error/10 shrink-0 justify-self-end"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* 9. Career Preferences */}
          <Card id="section-preferences">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Compass className="h-4 w-4 text-primary-text" aria-hidden="true" />
                9. Career Preferences
              </CardTitle>
              <CardDescription>
                Specify preferred locations, work arrangement, and career interests.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {migration007Required && !migrationRequired && (
                <div role="status" className="rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-xs text-foreground">
                  <span className="font-bold">Migration 007 pending:</span>{' '}
                  Run <code className="font-mono text-primary-text">007_phase2_unified_career_profile.sql</code> in Supabase SQL Editor to persist Preferred Locations, Preferred Work Mode, and Career Interests. Target Job Roles and core sections already persist normally.
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <FormField label="Preferred Work Mode">
                  <Select
                    value={profile.workMode || 'unspecified'}
                    onChange={(e) => updateProfile({ ...profile, workMode: e.target.value })}
                  >
                    {WORK_MODE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Preferred Locations">
                  <TagInput
                    values={profile.preferredLocations || []}
                    onChange={(preferredLocations) => updateProfile({ ...profile, preferredLocations })}
                    placeholder="Add city or Remote and press Enter..."
                    ariaLabel="Preferred locations"
                  />
                </FormField>
              </div>

              <FormField label="Career Interests">
                <TagInput
                  values={profile.careerInterests || []}
                  onChange={(careerInterests) => updateProfile({ ...profile, careerInterests })}
                  placeholder="e.g. Developer Tools, FinTech, AI Systems (press Enter)..."
                  ariaLabel="Career interests"
                />
              </FormField>
            </CardContent>
          </Card>

          {/* Sticky Footer Save Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-card">
            <span className="text-xs text-muted">
              {isDirty ? 'You have unsaved changes in your Career Profile.' : 'All profile sections are up to date.'}
            </span>
            <Button type="submit" isLoading={saving} className="w-full sm:w-auto">
              <Save className="mr-2 h-4 w-4" aria-hidden="true" />
              Save Career Profile
            </Button>
          </div>
        </form>
      ) : null}

      <ReviewProfileImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        resumes={resumes}
        currentProfile={profile}
        legacyDefaults={legacyDefaults}
        token={token}
        onApproveSave={async (approvedProfile) => {
          const savedOk = await persistProfile(
            approvedProfile,
            'Approved import changes saved to your Career Profile.'
          );
          if (!savedOk) {
            throw new Error('Please fix the highlighted profile validation errors before saving.');
          }
        }}
      />
    </PageShell>
  );
}
