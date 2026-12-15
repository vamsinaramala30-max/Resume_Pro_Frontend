import { useEffect, useState } from 'react';
import {
  FileText,
  FileUp,
  UserCheck,
  Check,
  Loader2,
  AlertCircle,
  ArrowLeft,
} from 'lucide-react';
import {
  Modal,
  Button,
  Input,
  Textarea,
  Select,
  FormField,
  Badge,
} from '../ui/index.jsx';
import TagInput from '../resume/TagInput.jsx';
import {
  apiSeedCareerProfileFromResume,
  apiPreviewProfileImport,
} from '../../lib/apiCareer.js';
import { apiImportResumeFile } from '../../lib/apiResume.js';
import { mergeLegacyDefaultsIntoProfile } from '../../lib/career/careerHelpers.js';

const IMPORT_SECTIONS = [
  { id: 'basics', label: 'Contact & Links' },
  { id: 'summary', label: 'Career Summary' },
  { id: 'experience', label: 'Work Experience' },
  { id: 'education', label: 'Education' },
  { id: 'projects', label: 'Projects' },
  { id: 'skills', label: 'Skills' },
  { id: 'certifications', label: 'Certifications' },
  { id: 'achievements', label: 'Achievements' },
  { id: 'languages', label: 'Languages' },
  { id: 'targetRoles', label: 'Target Roles' },
];

export default function ReviewProfileImportModal({
  open,
  onClose,
  resumes = [],
  currentProfile,
  legacyDefaults,
  token,
  onApproveSave,
}) {
  const [sourceTab, setSourceTab] = useState(resumes.length > 0 ? 'resume' : 'file');
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [uploadFile, setUploadFile] = useState(null);
  const [mode, setMode] = useState('merge');
  const [selectedSections, setSelectedSections] = useState(() => IMPORT_SECTIONS.map((s) => s.id));
  const [legacyFields, setLegacyFields] = useState(['headline', 'summary', 'phone', 'location']);

  const [step, setStep] = useState('select'); // 'select' | 'review'
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [previewProfile, setPreviewProfile] = useState(null);

  useEffect(() => {
    if (!open) return;
    setStep('select');
    setError('');
    setPreviewProfile(null);
    setUploadFile(null);
    if (resumes.length > 0) {
      const master = resumes.find((r) => r.isMaster) || resumes[0];
      setSelectedResumeId(master.id);
      setSourceTab('resume');
    } else if (legacyDefaults?.hasLegacyData) {
      setSourceTab('legacy');
    } else {
      setSourceTab('file');
    }
  }, [open, resumes, legacyDefaults?.hasLegacyData]);

  const toggleSection = (id) => {
    setSelectedSections((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleLegacyField = (field) => {
    setLegacyFields((prev) =>
      prev.includes(field) ? prev.filter((item) => item !== field) : [...prev, field]
    );
  };

  const handleGeneratePreview = async () => {
    setError('');
    if (sourceTab === 'legacy') {
      if (legacyFields.length === 0) {
        setError('Select at least one legacy account field to preview.');
        return;
      }
      const next = mergeLegacyDefaultsIntoProfile(
        currentProfile || {},
        legacyDefaults || {},
        legacyFields,
        mode === 'replace'
      );
      setPreviewProfile(next);
      setStep('review');
      return;
    }

    if (selectedSections.length === 0) {
      setError('Select at least one section to preview.');
      return;
    }

    setBusy(true);
    try {
      if (sourceTab === 'resume') {
        if (!selectedResumeId) {
          setError('Select a resume to preview.');
          return;
        }
        const res = await apiSeedCareerProfileFromResume(selectedResumeId, {
          mode,
          sections: selectedSections,
          previewOnly: true,
        });
        setPreviewProfile(res.profile);
        setStep('review');
      } else {
        if (!uploadFile) {
          setError('Choose a PDF or DOCX resume file.');
          return;
        }
        const parsed = await apiImportResumeFile({ file: uploadFile, token });
        const previewRes = await apiPreviewProfileImport({
          payload: parsed.payload,
          mode,
          sections: selectedSections,
        });
        setPreviewProfile(previewRes.profile);
        setStep('review');
      }
    } catch (err) {
      setError(err?.message || 'Unable to generate import preview.');
    } finally {
      setBusy(false);
    }
  };

  const handleApproveAndSave = async () => {
    if (!previewProfile) return;
    setSaving(true);
    setError('');
    try {
      await onApproveSave?.(previewProfile);
      onClose?.();
    } catch (err) {
      setError(err?.message || 'Unable to save approved changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={step === 'select' ? 'Reviewable Profile Import' : 'Review & Approve Changes'}
      description={
        step === 'select'
          ? 'Preview entries before saving. Nothing is written to your Career Profile until you approve.'
          : 'Inspect and edit the previewed data below. Existing entries stay intact unless you selected Replace.'
      }
      size="lg"
      footer={
        step === 'select' ? (
          <>
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              isLoading={busy}
              onClick={handleGeneratePreview}
            >
              Preview Import
            </Button>
          </>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setStep('select')}
              disabled={saving}
            >
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              Back
            </Button>
            <Button
              type="button"
              size="sm"
              isLoading={saving}
              onClick={handleApproveAndSave}
            >
              Approve &amp; Save to Profile
            </Button>
          </>
        )
      }
    >
      <div className="space-y-5">
        {error && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-error/30 bg-error/10 p-3.5 text-xs text-error">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {step === 'select' ? (
          <>
            {/* Source Switcher */}
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Import source">
              <button
                type="button"
                role="tab"
                aria-selected={sourceTab === 'resume'}
                onClick={() => setSourceTab('resume')}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                  sourceTab === 'resume'
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-surface text-muted border-border hover:text-foreground'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                Saved Resume ({resumes.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={sourceTab === 'file'}
                onClick={() => setSourceTab('file')}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                  sourceTab === 'file'
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-surface text-muted border-border hover:text-foreground'
                }`}
              >
                <FileUp className="h-3.5 w-3.5" />
                Upload PDF / DOCX
              </button>
              {legacyDefaults?.hasLegacyData && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={sourceTab === 'legacy'}
                  onClick={() => setSourceTab('legacy')}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                    sourceTab === 'legacy'
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-surface text-muted border-border hover:text-foreground'
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Account Legacy Fields
                </button>
              )}
            </div>

            {sourceTab === 'resume' && (
              resumes.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-4 text-xs text-muted">
                  You do not have saved resumes yet. Try uploading a PDF or DOCX file instead.
                </p>
              ) : (
                <FormField label="Choose Source Resume">
                  <Select
                    value={selectedResumeId}
                    onChange={(e) => setSelectedResumeId(e.target.value)}
                  >
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title || 'Untitled Resume'} {r.isMaster ? '(Master)' : ''}
                      </option>
                    ))}
                  </Select>
                </FormField>
              )
            )}

            {sourceTab === 'file' && (
              <FormField
                label="Upload PDF or DOCX"
                hint="Maximum 5 MB. Text is extracted locally for your review without overwriting anything."
              >
                <Input
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                />
              </FormField>
            )}

            {sourceTab === 'legacy' && (
              <div className="space-y-2 rounded-2xl border border-border bg-surface p-4">
                <p className="text-xs font-semibold text-foreground">
                  Select legacy account fields to review:
                </p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {[
                    { id: 'headline', label: 'Profession -> Headline', value: legacyDefaults?.headline },
                    { id: 'phone', label: 'Phone', value: legacyDefaults?.phone },
                    { id: 'location', label: 'Location', value: legacyDefaults?.location },
                    { id: 'summary', label: 'Bio -> Summary', value: legacyDefaults?.summary },
                  ]
                    .filter((item) => Boolean(item.value))
                    .map((item) => {
                      const active = legacyFields.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleLegacyField(item.id)}
                          aria-pressed={active}
                          className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-left text-xs ${
                            active
                              ? 'border-primary/50 bg-primary/10 text-foreground'
                              : 'border-border bg-card text-muted'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-bold">{item.label}</div>
                            <div className="truncate text-[11px] text-muted mt-0.5">{item.value}</div>
                          </div>
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                              active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card'
                            }`}
                          >
                            {active && <Check className="h-3 w-3" />}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            {/* Merge vs Replace */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-border bg-surface p-3.5 text-xs">
              <div>
                <span className="font-bold text-foreground">Conflict Handling</span>
                <p className="text-[11px] text-muted">
                  Merge keeps existing profile entries and appends only new items.
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-border bg-card p-0.5 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setMode('merge')}
                  className={`rounded-md px-3 py-1.5 font-bold transition ${
                    mode === 'merge' ? 'bg-primary text-primary-foreground' : 'text-muted hover:text-foreground'
                  }`}
                >
                  Merge (Safe)
                </button>
                <button
                  type="button"
                  onClick={() => setMode('replace')}
                  className={`rounded-md px-3 py-1.5 font-bold transition ${
                    mode === 'replace' ? 'bg-primary text-primary-foreground' : 'text-muted hover:text-foreground'
                  }`}
                >
                  Replace Selected
                </button>
              </div>
            </div>

            {sourceTab !== 'legacy' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted">
                    Sections to Include
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedSections(
                        selectedSections.length === IMPORT_SECTIONS.length
                          ? []
                          : IMPORT_SECTIONS.map((s) => s.id)
                      )
                    }
                    className="text-xs font-semibold text-primary-text hover:underline"
                  >
                    {selectedSections.length === IMPORT_SECTIONS.length ? 'Deselect all' : 'Select all'}
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {IMPORT_SECTIONS.map((sec) => {
                    const checked = selectedSections.includes(sec.id);
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => toggleSection(sec.id)}
                        aria-pressed={checked}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          checked
                            ? 'border-primary/50 bg-primary/10 text-foreground'
                            : 'border-border bg-surface text-muted hover:text-foreground'
                        }`}
                      >
                        <span>{sec.label}</span>
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded border ${
                            checked ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card'
                          }`}
                        >
                          {checked && <Check className="h-2.5 w-2.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        ) : previewProfile ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant="default" size="sm">
                Experience: {previewProfile.experience?.length || 0}
              </Badge>
              <Badge variant="default" size="sm">
                Education: {previewProfile.education?.length || 0}
              </Badge>
              <Badge variant="default" size="sm">
                Projects: {previewProfile.projects?.length || 0}
              </Badge>
              <Badge variant="default" size="sm">
                Skills: {(previewProfile.skills || []).reduce((acc, g) => acc + (g.items?.length || 0), 0)}
              </Badge>
              <Badge variant="default" size="sm">
                Certifications: {previewProfile.certifications?.length || 0}
              </Badge>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <FormField label="Professional Headline">
                <Input
                  value={previewProfile.headline || ''}
                  onChange={(e) => setPreviewProfile({ ...previewProfile, headline: e.target.value })}
                />
              </FormField>
              <FormField label="Location">
                <Input
                  value={previewProfile.location || ''}
                  onChange={(e) => setPreviewProfile({ ...previewProfile, location: e.target.value })}
                />
              </FormField>
              <FormField label="Phone">
                <Input
                  value={previewProfile.phone || ''}
                  onChange={(e) => setPreviewProfile({ ...previewProfile, phone: e.target.value })}
                />
              </FormField>
              <FormField label="Target Roles">
                <TagInput
                  values={previewProfile.targetRoles || []}
                  onChange={(targetRoles) => setPreviewProfile({ ...previewProfile, targetRoles })}
                  placeholder="Add target role..."
                  ariaLabel="Target roles"
                />
              </FormField>
            </div>

            {(previewProfile.website || previewProfile.linkedin || previewProfile.github) && (
              <div className="flex flex-wrap gap-2 text-xs text-muted rounded-xl border border-border bg-surface p-3">
                {previewProfile.website && <span>Website: <strong className="text-foreground">{previewProfile.website}</strong></span>}
                {previewProfile.linkedin && <span>LinkedIn: <strong className="text-foreground">{previewProfile.linkedin}</strong></span>}
                {previewProfile.github && <span>GitHub: <strong className="text-foreground">{previewProfile.github}</strong></span>}
              </div>
            )}

            <FormField label="Career Summary">
              <Textarea
                rows={3}
                value={previewProfile.summary || ''}
                onChange={(e) => setPreviewProfile({ ...previewProfile, summary: e.target.value })}
              />
            </FormField>

            {((previewProfile.experience?.length || 0) > 0 ||
              (previewProfile.education?.length || 0) > 0 ||
              (previewProfile.projects?.length || 0) > 0 ||
              (previewProfile.skills || []).some((g) => (g.items || []).length > 0)) && (
              <div className="rounded-xl border border-border bg-surface/70 p-3.5 space-y-2 text-xs">
                <div className="font-bold text-foreground">Previewed Section Entries</div>
                {previewProfile.experience?.length > 0 && (
                  <p className="text-muted">
                    <span className="font-semibold text-foreground">Experience: </span>
                    {previewProfile.experience.slice(0, 4).map((e) => [e.role, e.company].filter(Boolean).join(' @ ') || 'Role').join(' • ')}
                    {previewProfile.experience.length > 4 ? ` (+${previewProfile.experience.length - 4} more)` : ''}
                  </p>
                )}
                {previewProfile.education?.length > 0 && (
                  <p className="text-muted">
                    <span className="font-semibold text-foreground">Education: </span>
                    {previewProfile.education.slice(0, 3).map((ed) => [ed.degree, ed.institution].filter(Boolean).join(' — ') || 'Education').join(' • ')}
                    {previewProfile.education.length > 3 ? ` (+${previewProfile.education.length - 3} more)` : ''}
                  </p>
                )}
                {previewProfile.projects?.length > 0 && (
                  <p className="text-muted">
                    <span className="font-semibold text-foreground">Projects: </span>
                    {previewProfile.projects.slice(0, 4).map((p) => p.name || 'Project').join(' • ')}
                    {previewProfile.projects.length > 4 ? ` (+${previewProfile.projects.length - 4} more)` : ''}
                  </p>
                )}
                {(previewProfile.skills || []).some((g) => (g.items || []).length > 0) && (
                  <p className="text-muted">
                    <span className="font-semibold text-foreground">Skills: </span>
                    {previewProfile.skills.flatMap((g) => g.items || []).slice(0, 12).join(', ')}
                    {previewProfile.skills.flatMap((g) => g.items || []).length > 12 ? '…' : ''}
                  </p>
                )}
              </div>
            )}

            <p className="text-xs text-muted">
              You can fine-tune individual experience, education, project, skill, certification, achievement, and language entries right after saving on the Career Profile page.
            </p>
          </div>
        ) : (
          <div className="py-8 flex items-center justify-center gap-2 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin text-primary-text" /> Preparing preview...
          </div>
        )}
      </div>
    </Modal>
  );
}
