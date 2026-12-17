import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Compass,
  Check,
  Search,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Clock,
  Layers,
  Code2,
  Users,
} from 'lucide-react';
import { PageShell, PageHeader } from '../../components/layout/PageShell.jsx';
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
import TagInput from '../../components/resume/TagInput.jsx';
import {
  apiGetCareerOnboarding,
  apiSaveCareerOnboarding,
  apiSkipCareerOnboarding,
  EDUCATION_LEVEL_OPTIONS,
  EXPERIENCE_LEVEL_OPTIONS,
  DIFFICULTY_OPTIONS,
  CAREER_INTEREST_SUGGESTIONS,
  recommendDifficultyForExperience,
  formatDurationSeconds,
} from '../../lib/apiAssessment.js';
import { useAuth } from '../../lib/authStore.js';
import { useToasts } from '../../lib/toastStore.js';
import { useSeo } from '../../lib/seo.js';

export default function CareerOnboarding() {
  useSeo({
    title: 'Career Onboarding & Skill Selection | Resume PRO',
    description: 'Set your career objective, target role, education, experience, and skills to unlock personalized assessments.',
  });

  const navigate = useNavigate();
  const { token } = useAuth();
  const { addToast } = useToasts();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [error, setError] = useState('');
  const [formErrors, setFormErrors] = useState({});

  const [categories, setCategories] = useState([]);
  const [skills, setSkills] = useState([]);
  const [existingRequirements, setExistingRequirements] = useState([]);

  const [careerObjective, setCareerObjective] = useState('');
  const [primaryTargetRole, setPrimaryTargetRole] = useState('');
  const [targetRoles, setTargetRoles] = useState([]);
  const [careerInterests, setCareerInterests] = useState([]);
  const [educationLevel, setEducationLevel] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('');
  const [yearsExperience, setYearsExperience] = useState('');
  const [preferredDifficulty, setPreferredDifficulty] = useState('beginner');
  const [difficultyManuallyPicked, setDifficultyManuallyPicked] = useState(false);
  const [selectedSkillIds, setSelectedSkillIds] = useState([]);
  const [syncToCareerProfile, setSyncToCareerProfile] = useState(true);

  const [kindFilter, setKindFilter] = useState('all'); // 'all' | 'technical' | 'non_technical'
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const loadOnboarding = useCallback(async () => {
    if (!token) {
      navigate('/auth');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await apiGetCareerOnboarding();
      setCategories(res.categories || []);
      setSkills(res.skills || []);
      setExistingRequirements(res.requirements || []);
      const ob = res.onboarding || {};
      setCareerObjective(ob.careerObjective || '');
      setPrimaryTargetRole(ob.primaryTargetRole || '');
      setTargetRoles(Array.isArray(ob.targetRoles) ? ob.targetRoles : []);
      setCareerInterests(Array.isArray(ob.careerInterests) ? ob.careerInterests : []);
      setEducationLevel(ob.educationLevel || '');
      setExperienceLevel(ob.experienceLevel || '');
      if (ob.preferredDifficulty) {
        setPreferredDifficulty(ob.preferredDifficulty);
        setDifficultyManuallyPicked(true);
      } else {
        setPreferredDifficulty(recommendDifficultyForExperience(ob.experienceLevel || ''));
      }
      if (ob.yearsExperience !== null && ob.yearsExperience !== undefined) {
        setYearsExperience(String(ob.yearsExperience));
      }
      if (Array.isArray(ob.selectedSkillIds) && ob.selectedSkillIds.length > 0) {
        setSelectedSkillIds(ob.selectedSkillIds);
      }
    } catch (err) {
      if (err?.status === 401) navigate('/auth');
      else setError(err?.message || 'Unable to load Career Onboarding.');
    } finally {
      setLoading(false);
    }
  }, [token, navigate]);

  useEffect(() => {
    loadOnboarding();
  }, [loadOnboarding]);

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const requirementBySkillId = useMemo(
    () => new Map(existingRequirements.map((r) => [r.skillId, r])),
    [existingRequirements]
  );

  const filteredSkills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return skills.filter((s) => {
      if (kindFilter !== 'all' && s.skillKind !== kindFilter) return false;
      if (categoryFilter !== 'all' && s.categoryId !== categoryFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        (s.topics || []).some((t) => t.name.toLowerCase().includes(q))
      );
    });
  }, [skills, kindFilter, categoryFilter, searchQuery]);

  const toggleSkill = (skillId) => {
    const req = requirementBySkillId.get(skillId);
    if (req && req.attemptsCount > 0 && selectedSkillIds.includes(skillId)) {
      addToast('info', 'Assessment History Preserved', 'Skills with completed attempts stay linked to preserve your results.');
      return;
    }

    setSelectedSkillIds((prev) => {
      if (prev.includes(skillId)) {
        return prev.filter((id) => id !== skillId);
      }
      if (prev.length >= 20) {
        addToast('info', 'Limit Reached', 'Select up to 20 skills in discovery; you can add more anytime later.');
        return prev;
      }
      return [...prev, skillId];
    });
  };

  const toggleInterest = (interest) => {
    setCareerInterests((prev) => {
      if (prev.some((i) => i.toLowerCase() === interest.toLowerCase())) {
        return prev.filter((i) => i.toLowerCase() !== interest.toLowerCase());
      }
      if (prev.length >= 20) return prev;
      return [...prev, interest];
    });
  };

  const handleExperienceChange = (val) => {
    const nextVal = experienceLevel === val ? '' : val;
    setExperienceLevel(nextVal);
    if (!difficultyManuallyPicked) {
      setPreferredDifficulty(recommendDifficultyForExperience(nextVal));
    }
  };

  const handleSkipToBuilder = async () => {
    setSkipping(true);
    try {
      await apiSkipCareerOnboarding();
    } catch {
      // Never block user from skipping straight to Resume Builder
    } finally {
      setSkipping(false);
    }
    addToast('info', 'Skipped Discovery', 'Opening Resume Builder. You can return to Skills & Career Discovery anytime.');
    navigate('/builder', { state: { fresh: true } });
  };

  const validate = () => {
    const errs = {};
    if (yearsExperience !== '') {
      const yrs = Number(yearsExperience);
      if (!Number.isInteger(yrs) || yrs < 0 || yrs > 60) {
        errs.yearsExperience = 'Years of experience must be a whole number between 0 and 60.';
      }
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e, startFirstImmediately = false) => {
    e?.preventDefault();
    if (!validate()) {
      addToast('error', 'Check Input', 'Please fix the highlighted numeric field.');
      return;
    }

    setSaving(true);
    try {
      const res = await apiSaveCareerOnboarding({
        careerObjective: careerObjective.trim(),
        primaryTargetRole: primaryTargetRole.trim(),
        targetRoles: Array.from(new Set([primaryTargetRole.trim(), ...targetRoles].filter(Boolean))),
        careerInterests,
        educationLevel,
        experienceLevel,
        yearsExperience: yearsExperience !== '' ? Number(yearsExperience) : null,
        selectedSkillIds,
        preferredDifficulty,
        syncToCareerProfile,
      });

      addToast('success', 'Discovery Saved', 'Your preferences and assessment plan are saved.');

      if (startFirstImmediately) {
        const nextPending =
          (res.requirements || []).find((r) => r.status !== 'completed') ||
          res.requirements?.[0];
        if (nextPending?.skillId) {
          navigate(`/skills/assess/${nextPending.skillId}`);
          return;
        }
      }
      navigate('/skills');
    } catch (err) {
      addToast('error', 'Save Failed', err?.message || 'Unable to save onboarding details.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageShell>
      <PageHeader
        eyebrow="Optional · Career Discovery"
        title="Career Goals & Skill Discovery"
        description="Optional personalization to tailor skill assessments and learning roadmaps. You can skip right to building a resume anytime."
        primaryAction={
          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <Button
              type="button"
              isLoading={skipping}
              onClick={handleSkipToBuilder}
              size="sm"
              className="flex-1 sm:flex-none"
            >
              Skip for now &amp; Open Resume Builder
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
            </Button>
            <Button asChild variant="outline" size="sm" className="flex-1 sm:flex-none">
              <Link to="/skills">
                <ArrowLeft className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Skills Hub
              </Link>
            </Button>
          </div>
        }
      />

      {loading ? (
        <PageSkeleton cards={2} rows={2} />
      ) : error ? (
        <ErrorState title="Could not load onboarding" message={error} onRetry={loadOnboarding} />
      ) : (
        <form onSubmit={(e) => handleSubmit(e, false)} className="space-y-6">
          {/* 1. Career Direction & Background */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Compass className="h-4 w-4 text-primary-text" aria-hidden="true" />
                1. Career Objective, Role &amp; Experience
              </CardTitle>
              <CardDescription>
                These details personalize your assessment track and sync cleanly to your Career Profile.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <FormField
                label="Career Objective (Optional)"
                error={formErrors.careerObjective}
                hint="What kind of problems, roles, or impact are you targeting?"
              >
                <Textarea
                  rows={3}
                  maxLength={1000}
                  value={careerObjective}
                  onChange={(e) => setCareerObjective(e.target.value)}
                  placeholder="e.g., Seeking a backend or full-stack software engineering role building reliable APIs, scalable SQL data models, and accessible React interfaces."
                />
              </FormField>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <FormField
                  label="Primary Target Job Role (Optional)"
                  error={formErrors.primaryTargetRole}
                >
                  <Input
                    value={primaryTargetRole}
                    onChange={(e) => setPrimaryTargetRole(e.target.value)}
                    placeholder="e.g., Backend Engineer, ML Engineer"
                  />
                </FormField>

                <FormField
                  label="Education Level (Optional)"
                  error={formErrors.educationLevel}
                >
                  <Select
                    value={educationLevel}
                    onChange={(e) => setEducationLevel(e.target.value)}
                  >
                    <option value="">Prefer not to say / Skip</option>
                    {EDUCATION_LEVEL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField
                  label="Years of Experience (Optional)"
                  error={formErrors.yearsExperience}
                >
                  <Input
                    type="number"
                    min={0}
                    max={60}
                    value={yearsExperience}
                    onChange={(e) => setYearsExperience(e.target.value)}
                    placeholder="e.g., 2"
                  />
                </FormField>
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-medium text-foreground">
                  Experience Level (Optional)
                </span>
                <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  {EXPERIENCE_LEVEL_OPTIONS.map((lvl) => {
                    const active = experienceLevel === lvl.value;
                    return (
                      <button
                        key={lvl.value}
                        type="button"
                        onClick={() => handleExperienceChange(lvl.value)}
                        aria-pressed={active}
                        className={`rounded-xl border p-3 text-left transition min-h-[68px] ${
                          active
                            ? 'border-primary bg-primary/10 shadow-sm'
                            : 'border-border bg-surface hover:bg-surface-hover'
                        }`}
                      >
                        <div className="text-xs font-bold text-foreground">{lvl.label}</div>
                        <div className="text-[11px] text-muted mt-0.5">{lvl.hint}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-medium text-foreground">
                  Career Interests (Optional)
                </span>
                <div className="flex flex-wrap gap-2">
                  {CAREER_INTEREST_SUGGESTIONS.map((interest) => {
                    const selected = careerInterests.some(
                      (i) => i.toLowerCase() === interest.toLowerCase()
                    );
                    return (
                      <button
                        key={interest}
                        type="button"
                        onClick={() => toggleInterest(interest)}
                        aria-pressed={selected}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition min-h-[36px] ${
                          selected
                            ? 'border-primary bg-primary/15 text-primary-text'
                            : 'border-border bg-surface text-muted hover:text-foreground hover:bg-surface-hover'
                        }`}
                      >
                        {interest}
                      </button>
                    );
                  })}
                </div>
                <TagInput
                  values={careerInterests}
                  onChange={setCareerInterests}
                  placeholder="Add custom career interest and press Enter..."
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <FormField
                  label="Additional Target Roles (Optional)"
                  hint="Press Enter or comma to add secondary target roles."
                >
                  <TagInput
                    values={targetRoles}
                    onChange={setTargetRoles}
                    placeholder="e.g., Platform Engineer, Data Analyst"
                  />
                </FormField>

                <FormField
                  label="Preferred Assessment Difficulty"
                  hint={`Recommended for your profile: ${recommendDifficultyForExperience(experienceLevel)}. You can change this per skill anytime.`}
                >
                  <Select
                    value={preferredDifficulty}
                    onChange={(e) => {
                      setPreferredDifficulty(e.target.value);
                      setDifficultyManuallyPicked(true);
                    }}
                  >
                    {DIFFICULTY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>
            </CardContent>
          </Card>

          {/* 2. Multi-Skill Selection Catalog */}
          <Card>
            <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Sparkles className="h-4 w-4 text-primary-text" aria-hidden="true" />
                  2. Select Technical &amp; Non-Technical Skills ({selectedSkillIds.length} selected)
                </CardTitle>
                <CardDescription>
                  Select one or multiple skills to assess independently. Future additions never invalidate prior results.
                </CardDescription>
              </div>
              <div className="w-full sm:w-72 relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" aria-hidden="true" />
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search skills or topics..."
                  aria-label="Search skill catalog"
                  className="pl-10"
                />
              </div>
            </CardHeader>

            <CardContent className="space-y-5">
              {formErrors.selectedSkillIds && (
                <div role="alert" className="rounded-xl border border-error/30 bg-error/10 px-4 py-2.5 text-xs font-semibold text-error">
                  {formErrors.selectedSkillIds}
                </div>
              )}

              {/* Kind & Category Filters */}
              <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
                <div className="inline-flex rounded-xl border border-border bg-surface p-1 w-fit">
                  {[
                    { id: 'all', label: 'All Skills', icon: Layers },
                    { id: 'technical', label: 'Technical', icon: Code2 },
                    { id: 'non_technical', label: 'Non-Technical', icon: Users },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = kindFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setKindFilter(tab.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition min-h-[36px] ${
                          active
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted hover:text-foreground'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                      categoryFilter === 'all'
                        ? 'border-primary bg-primary/15 text-primary-text'
                        : 'border-border bg-surface text-muted hover:text-foreground'
                    }`}
                  >
                    All Categories
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                        categoryFilter === cat.id
                          ? 'border-primary bg-primary/15 text-primary-text'
                          : 'border-border bg-surface text-muted hover:text-foreground'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Skill Selection Cards */}
              {filteredSkills.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted">
                  No matching skills found. Try clearing your filters.
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {filteredSkills.map((skill) => {
                    const selected = selectedSkillIds.includes(skill.id);
                    const cat = categoryById.get(skill.categoryId);
                    const existingReq = requirementBySkillId.get(skill.id);

                    return (
                      <button
                        key={skill.id}
                        type="button"
                        onClick={() => toggleSkill(skill.id)}
                        aria-pressed={selected}
                        className={`group rounded-2xl border p-4 text-left transition flex flex-col justify-between gap-3 min-h-[140px] ${
                          selected
                            ? 'border-primary bg-primary/10 shadow-sm ring-1 ring-primary/30'
                            : 'border-border bg-surface/70 hover:bg-surface-hover hover:border-primary/40'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-sm font-extrabold text-foreground">
                                {skill.name}
                              </div>
                              <div className="text-[11px] text-muted">
                                {cat?.name || 'General'}
                              </div>
                            </div>
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition ${
                                selected
                                  ? 'border-primary bg-primary text-primary-foreground'
                                  : 'border-input bg-card text-transparent group-hover:border-primary/50'
                              }`}
                              aria-hidden="true"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </span>
                          </div>

                          <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                            {skill.description}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-border/60 text-[11px]">
                          <Badge
                            variant={skill.skillKind === 'non_technical' ? 'purple' : 'blue'}
                            size="sm"
                          >
                            {skill.skillKind === 'non_technical' ? 'Non-Technical' : 'Technical'}
                          </Badge>
                          <span className="inline-flex items-center gap-1 text-muted">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {formatDurationSeconds(skill.defaultTimeLimitSeconds)} · {skill.defaultQuestionCount}Q
                          </span>
                          {existingReq?.status === 'completed' && (
                            <Badge variant="emerald" size="sm">
                              Passed ({existingReq.bestScorePercent}%)
                            </Badge>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              <label className="flex items-center gap-2.5 pt-2 text-xs sm:text-sm text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={syncToCareerProfile}
                  onChange={(e) => setSyncToCareerProfile(e.target.checked)}
                  className="h-4 w-4 rounded border-input accent-primary"
                />
                <span>Also add selected skills and target roles to my Career Profile</span>
              </label>
            </CardContent>
          </Card>

          {/* Action Bar */}
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs sm:text-sm text-muted">
              <strong className="text-foreground">{selectedSkillIds.length}</strong> skill
              {selectedSkillIds.length === 1 ? '' : 's'} selected. Assessments are optional and help personalize your learning roadmap.
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="ghost"
                isLoading={skipping}
                onClick={handleSkipToBuilder}
                className="w-full sm:w-auto"
              >
                Skip for now &amp; Open Resume Builder
              </Button>
              <Button
                type="submit"
                variant="outline"
                isLoading={saving}
                className="w-full sm:w-auto"
              >
                Save &amp; View Skill Hub
              </Button>
              {selectedSkillIds.length > 0 && (
                <Button
                  type="button"
                  isLoading={saving}
                  onClick={(e) => handleSubmit(e, true)}
                  className="w-full sm:w-auto"
                >
                  Save &amp; Start First Assessment
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>
        </form>
      )}
    </PageShell>
  );
}
