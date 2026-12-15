import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UserCheck,
  Save,
  Plus,
  Trash2,
  Loader2,
  RefreshCw,
  FileText,
  Download,
  Sparkles,
  AlertCircle,
  Briefcase,
  GraduationCap,
  Lightbulb,
  Brain,
  Award,
  Link2,
} from 'lucide-react';
import CareerWorkspaceNav from '../../components/career/CareerWorkspaceNav.jsx';
import TagInput from '../../components/resume/TagInput.jsx';
import {
  apiGetCareerProfile,
  apiSaveCareerProfile,
  apiSeedCareerProfileFromResume,
} from '../../lib/apiCareer.js';
import { apiGetMyResumes } from '../../lib/apiResume.js';
import { createResumeFromCareerProfile } from '../../lib/career/careerHelpers.js';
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

export default function CareerProfile() {
  useSeo({
    title: 'Career Profile | Resume PRO',
    description: 'Maintain your verified education, experience, skills, and projects independently from individual resumes.',
  });

  const navigate = useNavigate();
  const { user, token } = useAuth();
  const { addToast } = useToasts();

  const [profile, setProfile] = useState(null);
  const [completeness, setCompleteness] = useState({ percent: 0, missing: [] });
  const [migrationRequired, setMigrationRequired] = useState(false);
  const [resumes, setResumes] = useState([]);
  const [seedResumeId, setSeedResumeId] = useState('');
  const [seedMode, setSeedMode] = useState('merge');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    if (!token) {
      navigate('/auth');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [profRes, resList] = await Promise.all([
        apiGetCareerProfile(),
        apiGetMyResumes({ token }).catch(() => []),
      ]);
      setProfile(profRes.profile);
      setCompleteness(profRes.completeness || { percent: 0, missing: [] });
      setMigrationRequired(Boolean(profRes.migrationRequired));
      const list = Array.isArray(resList) ? resList : [];
      setResumes(list);
      if (list.length > 0 && !seedResumeId) {
        const master = list.find((r) => r.isMaster) || list[0];
        setSeedResumeId(master.id);
      }
    } catch (err) {
      if (err?.status === 401) navigate('/auth');
      else setError(err?.message || 'Unable to load Career Profile.');
    } finally {
      setLoading(false);
    }
  }, [token, navigate, seedResumeId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!profile) return;
    setSaving(true);
    try {
      const res = await apiSaveCareerProfile(profile);
      setProfile(res.profile);
      setCompleteness(res.completeness || completeness);
      addToast('success', 'Career Profile Saved', 'Your verified career data has been saved.');
    } catch (err) {
      addToast('error', 'Save Failed', err?.message || 'Unable to save Career Profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleSeedFromResume = async () => {
    if (!seedResumeId) return;
    setSeeding(true);
    try {
      const res = await apiSeedCareerProfileFromResume(seedResumeId, seedMode);
      setProfile(res.profile);
      setCompleteness(res.completeness || completeness);
      addToast('success', 'Profile Populated', 'Imported entries from your saved resume.');
    } catch (err) {
      addToast('error', 'Import Failed', err?.message || 'Unable to import from resume.');
    } finally {
      setSeeding(false);
    }
  };

  const handleCreateResumeFromProfile = () => {
    if (!profile) return;
    const payload = createResumeFromCareerProfile(profile, user, 'ats');
    navigate('/builder', {
      state: {
        importedPayload: payload,
        importedTitle: profile.headline ? `${user?.name || 'My'} — ${profile.headline}` : 'Career Profile Resume',
      },
    });
  };

  const updateArrayItem = (field, index, patch) => {
    setProfile((prev) => ({
      ...prev,
      [field]: (prev[field] || []).map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  };

  const removeArrayItem = (field, index) => {
    setProfile((prev) => ({
      ...prev,
      [field]: (prev[field] || []).filter((_, i) => i !== index),
    }));
  };

  return (
    <div className="w-full min-h-[75vh] py-4 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <CareerWorkspaceNav migrationRequired={migrationRequired} />

        {loading ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-28 rounded-3xl border border-border bg-card" />
            <div className="h-64 rounded-3xl border border-border bg-card" />
          </div>
        ) : error ? (
          <div className="rounded-3xl border border-rose-500/30 bg-rose-500/10 p-8 text-center space-y-3">
            <AlertCircle className="h-8 w-8 text-rose-400 mx-auto" />
            <p className="text-sm text-rose-300">{error}</p>
            <button
              type="button"
              onClick={loadAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-card px-4 py-2 text-xs font-bold text-foreground"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        ) : profile ? (
          <form onSubmit={handleSave} className="space-y-6">
            {/* Top Bar: Independence Note + Seed + Create Resume */}
            <section className="rounded-3xl border border-border bg-card p-6 shadow-card space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-black text-foreground flex items-center gap-2">
                    <UserCheck className="h-5 w-5 text-primary" />
                    Verified Career Profile ({completeness.percent}% Complete)
                  </h2>
                  <p className="text-xs text-muted mt-1">
                    Your Career Profile is your master source of truth and stays separate from individual tailored resumes.
                    {completeness.missing?.length > 0 && ` Missing: ${completeness.missing.join(', ')}.`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCreateResumeFromProfile}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-xs font-bold text-foreground hover:bg-surface-hover"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    Create Resume from Profile
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground hover:brightness-110 disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    {saving ? 'Saving...' : 'Save Career Profile'}
                  </button>
                </div>
              </div>

              {resumes.length > 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-2xl border border-border bg-surface-elevated p-3.5 text-xs">
                  <div className="flex items-center gap-2 font-bold text-foreground shrink-0">
                    <Download className="h-3.5 w-3.5 text-primary" />
                    Seed from Existing Resume:
                  </div>
                  <select
                    aria-label="Select resume to import into career profile"
                    value={seedResumeId}
                    onChange={(e) => setSeedResumeId(e.target.value)}
                    className="flex-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs text-foreground"
                  >
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title || 'Untitled Resume'} {r.isMaster ? '★ Master' : ''}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Import mode"
                    value={seedMode}
                    onChange={(e) => setSeedMode(e.target.value)}
                    className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs text-foreground"
                  >
                    <option value="merge">Merge New Entries</option>
                    <option value="replace">Replace Profile</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleSeedFromResume}
                    disabled={seeding || !seedResumeId}
                    className="rounded-xl bg-primary/15 border border-primary/30 px-3.5 py-1.5 text-xs font-bold text-primary hover:bg-primary/25 disabled:opacity-50"
                  >
                    {seeding ? 'Importing...' : 'Import'}
                  </button>
                </div>
              )}
            </section>

            {/* Basics & Target Roles */}
            <section className="rounded-3xl border border-border bg-card p-6 shadow-card space-y-4">
              <h3 className="text-base font-black text-foreground flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                Headline, Summary &amp; Links
              </h3>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-muted mb-1">Professional Headline</label>
                  <input
                    value={profile.headline}
                    onChange={(e) => setProfile({ ...profile, headline: e.target.value })}
                    placeholder="e.g. Senior Full-Stack Engineer"
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-muted mb-1">Location</label>
                  <input
                    value={profile.location}
                    onChange={(e) => setProfile({ ...profile, location: e.target.value })}
                    placeholder="City, Country"
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-muted mb-1">Phone</label>
                  <input
                    value={profile.phone}
                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-muted mb-1">LinkedIn URL</label>
                  <input
                    value={profile.linkedin}
                    onChange={(e) => setProfile({ ...profile, linkedin: e.target.value })}
                    placeholder="https://linkedin.com/in/..."
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-muted mb-1">GitHub URL</label>
                  <input
                    value={profile.github}
                    onChange={(e) => setProfile({ ...profile, github: e.target.value })}
                    placeholder="https://github.com/..."
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-muted mb-1">Portfolio / Website</label>
                  <input
                    value={profile.website}
                    onChange={(e) => setProfile({ ...profile, website: e.target.value })}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold uppercase text-muted mb-1">Target Roles</label>
                  <TagInput
                    tags={profile.targetRoles || []}
                    onChange={(targetRoles) => setProfile({ ...profile, targetRoles })}
                    placeholder="Type a role and press Enter (e.g. Backend Engineer)"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-muted mb-1">Years of Experience</label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={profile.yearsExperience ?? ''}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        yearsExperience: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    placeholder="e.g. 5"
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-muted mb-1">Master Career Summary</label>
                <textarea
                  rows={3}
                  value={profile.summary}
                  onChange={(e) => setProfile({ ...profile, summary: e.target.value })}
                  placeholder="Summarize your verified domain expertise, strengths, and career focus..."
                  className="w-full rounded-xl border border-border bg-background p-3.5 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>

              {/* Custom Links */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase text-muted flex items-center gap-1.5">
                    <Link2 className="h-3.5 w-3.5 text-primary" /> Custom Profile Links
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setProfile({
                        ...profile,
                        links: [...(profile.links || []), { id: makeId(), label: '', url: '' }],
                      })
                    }
                    className="text-xs font-bold text-primary hover:underline"
                  >
                    + Add Link
                  </button>
                </div>
                {(profile.links || []).map((lnk, idx) => (
                  <div key={lnk.id || idx} className="flex gap-2">
                    <input
                      value={lnk.label}
                      onChange={(e) => updateArrayItem('links', idx, { label: e.target.value })}
                      placeholder="Label (e.g. Kaggle)"
                      className="w-40 rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                    />
                    <input
                      value={lnk.url}
                      onChange={(e) => updateArrayItem('links', idx, { url: e.target.value })}
                      placeholder="https://..."
                      className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                    />
                    <button
                      type="button"
                      onClick={() => removeArrayItem('links', idx)}
                      aria-label="Remove link"
                      className="p-2 text-rose-400 hover:bg-rose-500/10 rounded-xl"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Work Experience */}
            <section className="rounded-3xl border border-border bg-card p-6 shadow-card space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-foreground flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-primary" />
                  Verified Work Experience ({profile.experience?.length || 0})
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setProfile({ ...profile, experience: [...(profile.experience || []), newExperienceItem()] })
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-foreground hover:bg-surface-hover"
                >
                  <Plus className="h-3.5 w-3.5 text-primary" /> Add Role
                </button>
              </div>

              {(profile.experience || []).length === 0 ? (
                <p className="text-xs text-muted border border-dashed border-border rounded-2xl p-5 text-center">
                  No work experience added yet.
                </p>
              ) : (
                <div className="space-y-4">
                  {profile.experience.map((exp, idx) => (
                    <div key={exp.id || idx} className="rounded-2xl border border-border bg-surface-elevated p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-primary">Role #{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => removeArrayItem('experience', idx)}
                          aria-label="Delete experience entry"
                          className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded-lg"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <input
                          value={exp.role}
                          onChange={(e) => updateArrayItem('experience', idx, { role: e.target.value })}
                          placeholder="Job Title"
                          className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                        />
                        <input
                          value={exp.company}
                          onChange={(e) => updateArrayItem('experience', idx, { company: e.target.value })}
                          placeholder="Company"
                          className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                        />
                        <input
                          value={exp.startDate}
                          onChange={(e) => updateArrayItem('experience', idx, { startDate: e.target.value })}
                          placeholder="Start (e.g. Jan 2022)"
                          className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                        />
                        <div className="flex items-center gap-2">
                          <input
                            value={exp.current ? 'Present' : exp.endDate}
                            disabled={exp.current}
                            onChange={(e) => updateArrayItem('experience', idx, { endDate: e.target.value })}
                            placeholder="End Date"
                            className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground disabled:opacity-60"
                          />
                          <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted shrink-0">
                            <input
                              type="checkbox"
                              checked={Boolean(exp.current)}
                              onChange={(e) => updateArrayItem('experience', idx, { current: e.target.checked })}
                            />
                            Current
                          </label>
                        </div>
                      </div>
                      <textarea
                        rows={3}
                        value={(exp.bullets || []).join('\n')}
                        onChange={(e) =>
                          updateArrayItem('experience', idx, {
                            bullets: e.target.value.split(/\r?\n/).map((s) => s.replace(/^[•\-*]\s*/, '')),
                          })
                        }
                        placeholder="Achievement bullets (one per line)"
                        className="w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground"
                      />
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Education */}
            <section className="rounded-3xl border border-border bg-card p-6 shadow-card space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-foreground flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-primary" />
                  Education ({profile.education?.length || 0})
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setProfile({ ...profile, education: [...(profile.education || []), newEducationItem()] })
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-foreground hover:bg-surface-hover"
                >
                  <Plus className="h-3.5 w-3.5 text-primary" /> Add Education
                </button>
              </div>

              {(profile.education || []).length === 0 ? (
                <p className="text-xs text-muted border border-dashed border-border rounded-2xl p-5 text-center">
                  No education entries added yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {profile.education.map((ed, idx) => (
                    <div key={ed.id || idx} className="rounded-2xl border border-border bg-surface-elevated p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-primary">Education #{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => removeArrayItem('education', idx)}
                          aria-label="Delete education entry"
                          className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded-lg"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <input
                          value={ed.degree}
                          onChange={(e) => updateArrayItem('education', idx, { degree: e.target.value })}
                          placeholder="Degree (e.g. B.Tech)"
                          className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                        />
                        <input
                          value={ed.fieldOfStudy}
                          onChange={(e) => updateArrayItem('education', idx, { fieldOfStudy: e.target.value })}
                          placeholder="Field of Study"
                          className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                        />
                        <input
                          value={ed.institution}
                          onChange={(e) => updateArrayItem('education', idx, { institution: e.target.value })}
                          placeholder="Institution"
                          className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                        />
                        <input
                          value={ed.endDate}
                          onChange={(e) => updateArrayItem('education', idx, { endDate: e.target.value })}
                          placeholder="Graduation Year"
                          className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Projects */}
            <section className="rounded-3xl border border-border bg-card p-6 shadow-card space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-foreground flex items-center gap-2">
                  <Lightbulb className="h-4 w-4 text-primary" />
                  Projects ({profile.projects?.length || 0})
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setProfile({ ...profile, projects: [...(profile.projects || []), newProjectItem()] })
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-foreground hover:bg-surface-hover"
                >
                  <Plus className="h-3.5 w-3.5 text-primary" /> Add Project
                </button>
              </div>

              {(profile.projects || []).length === 0 ? (
                <p className="text-xs text-muted border border-dashed border-border rounded-2xl p-5 text-center">
                  No projects added yet.
                </p>
              ) : (
                <div className="space-y-4">
                  {profile.projects.map((proj, idx) => (
                    <div key={proj.id || idx} className="rounded-2xl border border-border bg-surface-elevated p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-primary">Project #{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => removeArrayItem('projects', idx)}
                          aria-label="Delete project"
                          className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded-lg"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="grid sm:grid-cols-3 gap-3">
                        <input
                          value={proj.name}
                          onChange={(e) => updateArrayItem('projects', idx, { name: e.target.value })}
                          placeholder="Project Name"
                          className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                        />
                        <input
                          value={proj.role}
                          onChange={(e) => updateArrayItem('projects', idx, { role: e.target.value })}
                          placeholder="Your Role"
                          className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                        />
                        <input
                          value={proj.url}
                          onChange={(e) => updateArrayItem('projects', idx, { url: e.target.value })}
                          placeholder="Project URL"
                          className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                        />
                      </div>
                      <TagInput
                        tags={proj.techStack || []}
                        onChange={(techStack) => updateArrayItem('projects', idx, { techStack })}
                        placeholder="Add tech stack tags..."
                      />
                      <textarea
                        rows={2}
                        value={proj.description}
                        onChange={(e) => updateArrayItem('projects', idx, { description: e.target.value })}
                        placeholder="Brief project description and measurable impact..."
                        className="w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground"
                      />
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Skills */}
            <section className="rounded-3xl border border-border bg-card p-6 shadow-card space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-foreground flex items-center gap-2">
                  <Brain className="h-4 w-4 text-primary" />
                  Skills Library
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setProfile({
                      ...profile,
                      skills: [...(profile.skills || []), { id: makeId(), category: 'Additional Skills', items: [] }],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-foreground hover:bg-surface-hover"
                >
                  <Plus className="h-3.5 w-3.5 text-primary" /> Add Category
                </button>
              </div>

              <div className="space-y-3">
                {(profile.skills || []).map((grp, idx) => (
                  <div key={grp.id || idx} className="rounded-2xl border border-border bg-surface-elevated p-4 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <input
                        value={grp.category}
                        onChange={(e) => updateArrayItem('skills', idx, { category: e.target.value })}
                        className="flex-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-bold text-foreground"
                      />
                      {profile.skills.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeArrayItem('skills', idx)}
                          aria-label="Remove skill category"
                          className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded-lg"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <TagInput
                      tags={grp.items || []}
                      onChange={(items) => updateArrayItem('skills', idx, { items })}
                      placeholder="Add skill and press Enter..."
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* Certifications, Achievements & Languages */}
            <section className="rounded-3xl border border-border bg-card p-6 shadow-card space-y-4">
              <h3 className="text-base font-black text-foreground flex items-center gap-2">
                <Award className="h-4 w-4 text-primary" />
                Certifications, Achievements &amp; Languages
              </h3>
              <div className="grid md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-foreground">
                    <span>Certifications</span>
                    <button
                      type="button"
                      onClick={() =>
                        setProfile({ ...profile, certifications: [...(profile.certifications || []), newCertificationItem()] })
                      }
                      className="text-primary hover:underline"
                    >
                      + Add
                    </button>
                  </div>
                  {(profile.certifications || []).map((c, idx) => (
                    <div key={c.id || idx} className="rounded-xl border border-border bg-surface-elevated p-2.5 space-y-1.5">
                      <div className="flex gap-1">
                        <input
                          value={c.name}
                          onChange={(e) => updateArrayItem('certifications', idx, { name: e.target.value })}
                          placeholder="Certification Name"
                          className="flex-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                        />
                        <button type="button" onClick={() => removeArrayItem('certifications', idx)} className="text-rose-400 px-1">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <input
                        value={c.issuer}
                        onChange={(e) => updateArrayItem('certifications', idx, { issuer: e.target.value })}
                        placeholder="Issuer (e.g. AWS)"
                        className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-foreground">
                    <span>Achievements</span>
                    <button
                      type="button"
                      onClick={() =>
                        setProfile({ ...profile, achievements: [...(profile.achievements || []), newAchievementItem()] })
                      }
                      className="text-primary hover:underline"
                    >
                      + Add
                    </button>
                  </div>
                  {(profile.achievements || []).map((a, idx) => (
                    <div key={a.id || idx} className="rounded-xl border border-border bg-surface-elevated p-2.5 space-y-1.5">
                      <div className="flex gap-1">
                        <input
                          value={a.title}
                          onChange={(e) => updateArrayItem('achievements', idx, { title: e.target.value })}
                          placeholder="Achievement Title"
                          className="flex-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                        />
                        <button type="button" onClick={() => removeArrayItem('achievements', idx)} className="text-rose-400 px-1">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <input
                        value={a.issuer}
                        onChange={(e) => updateArrayItem('achievements', idx, { issuer: e.target.value })}
                        placeholder="Organization / Year"
                        className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-foreground">
                    <span>Languages</span>
                    <button
                      type="button"
                      onClick={() =>
                        setProfile({ ...profile, languages: [...(profile.languages || []), newLanguageItem()] })
                      }
                      className="text-primary hover:underline"
                    >
                      + Add
                    </button>
                  </div>
                  {(profile.languages || []).map((l, idx) => (
                    <div key={l.id || idx} className="rounded-xl border border-border bg-surface-elevated p-2.5 space-y-1.5">
                      <div className="flex gap-1">
                        <input
                          value={l.language}
                          onChange={(e) => updateArrayItem('languages', idx, { language: e.target.value })}
                          placeholder="Language"
                          className="flex-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                        />
                        <button type="button" onClick={() => removeArrayItem('languages', idx)} className="text-rose-400 px-1">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <input
                        value={l.proficiency}
                        onChange={(e) => updateArrayItem('languages', idx, { proficiency: e.target.value })}
                        placeholder="Proficiency (e.g. Native, Fluent)"
                        className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </form>
        ) : null}
      </div>
    </div>
  );
}
