import { useEffect, useState } from 'react';
import { Award, CheckCircle2, FileText, Loader2, ShieldCheck } from 'lucide-react';
import { Badge, Button, Modal } from '../ui/index.jsx';
import { apiGetResumeSkillSuggestions } from '../../lib/apiAssessment.js';
import { apiApplyVerifiedSkillsToResume } from '../../lib/apiResume.js';
import { useAuth } from '../../lib/authStore.js';
import { useToasts } from '../../lib/toastStore.js';

/**
 * User-approved resume integration dialog.
 * Lets the user review and explicitly choose which verified assessment-supported skills
 * to add into their resume's Skills section ONLY (never auto-modifying resumes or
 * fabricating certifications or work experience).
 */
export default function AddVerifiedSkillsModal({
  open,
  onClose,
  preselectedSkillIds = [],
  activeResumeId = '',
  activeResumeTitle = '',
  onApplyToActiveResume = null,
  onApplied = null,
}) {
  const { token } = useAuth();
  const { addToast } = useToasts();

  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [verifiedSkills, setVerifiedSkills] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [selectedSkillIds, setSelectedSkillIds] = useState([]);
  const [selectedResumeId, setSelectedResumeId] = useState(activeResumeId || '');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError('');

    apiGetResumeSkillSuggestions()
      .then((res) => {
        if (cancelled) return;
        const skills = Array.isArray(res?.verifiedSkills) ? res.verifiedSkills : [];
        const resumeList = Array.isArray(res?.resumes) ? res.resumes : [];
        setVerifiedSkills(skills);
        setResumes(resumeList);

        const defaultIds = preselectedSkillIds.length
          ? preselectedSkillIds.filter((id) => skills.some((s) => s.skillId === id))
          : skills.map((s) => s.skillId);
        setSelectedSkillIds(defaultIds);

        if (activeResumeId) {
          setSelectedResumeId(activeResumeId);
        } else if (resumeList.length > 0) {
          setSelectedResumeId(resumeList[0].id);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err?.message || 'Unable to load verified skills.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, activeResumeId, preselectedSkillIds]);

  const toggleSkill = (skillId) => {
    setSelectedSkillIds((prev) =>
      prev.includes(skillId) ? prev.filter((id) => id !== skillId) : [...prev, skillId]
    );
  };

  const handleConfirmApply = async () => {
    if (selectedSkillIds.length === 0) {
      addToast('error', 'Select Skills', 'Choose at least one verified skill to add.');
      return;
    }

    const chosenObjects = verifiedSkills.filter((s) => selectedSkillIds.includes(s.skillId));

    // Inside WorkspaceBuilder on an unsaved or local draft resume, merge directly into editor state with consent
    if (typeof onApplyToActiveResume === 'function' && (!selectedResumeId || selectedResumeId === activeResumeId)) {
      onApplyToActiveResume(chosenObjects);
      addToast(
        'success',
        'Verified Skills Added',
        `Added ${chosenObjects.length} verified skill${chosenObjects.length === 1 ? '' : 's'} to your resume Skills section.`
      );
      if (onClose) onClose();
      return;
    }

    if (!selectedResumeId) {
      addToast('error', 'Select a Resume', 'Choose a target saved resume first, or open Resume Builder.');
      return;
    }

    setApplying(true);
    try {
      const res = await apiApplyVerifiedSkillsToResume({
        token,
        id: selectedResumeId,
        skillIds: selectedSkillIds,
      });
      addToast(
        'success',
        'Resume Updated',
        `Added ${res?.addedSkills?.length || chosenObjects.length} verified skill(s) into "${res?.resume?.title || 'your resume'}". Existing certifications and experience were left untouched.`
      );
      if (onApplied) onApplied(res);
      if (onClose) onClose();
    } catch (err) {
      addToast('error', 'Update Failed', err?.message || 'Could not apply verified skills to resume.');
    } finally {
      setApplying(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Review & Add Verified Skills to Resume"
      description="Explicitly approve which passed assessment skills should be added to your resume's Skills section."
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-primary/25 bg-primary/10 px-3.5 py-2.5 text-xs text-foreground flex items-start gap-2.5">
          <ShieldCheck className="h-4 w-4 text-primary-text shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Resumes are never modified automatically. Approved skills are added only to your editable{' '}
            <strong>Skills</strong> section and are never converted into fake certifications or experience. General Readiness modules are excluded.
          </span>
        </div>

        {loading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Loading your verified assessment skills...
          </div>
        ) : error ? (
          <div className="rounded-xl border border-error/30 bg-error/10 p-3 text-xs text-error">
            {error}
          </div>
        ) : verifiedSkills.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface p-4 text-xs text-muted">
            You do not have any passed skill assessments yet. Pass any role or technical skill assessment to verify it before adding it to a resume.
          </div>
        ) : (
          <>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              <div className="text-xs font-semibold text-foreground">
                Verified Assessment-Supported Skills ({selectedSkillIds.length} selected)
              </div>
              {verifiedSkills.map((skill) => {
                const checked = selectedSkillIds.includes(skill.skillId);
                return (
                  <label
                    key={skill.skillId}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 cursor-pointer transition ${
                      checked
                        ? 'border-primary bg-primary/10'
                        : 'border-border bg-surface hover:bg-surface-hover'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSkill(skill.skillId)}
                        className="h-4 w-4 accent-primary shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground truncate">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                          <span className="truncate">{skill.name}</span>
                        </div>
                        <div className="text-[11px] text-muted">{skill.categoryName}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {skill.bestScorePercent !== null && (
                        <Badge variant="emerald" size="sm">
                          {Math.round(skill.bestScorePercent)}%
                        </Badge>
                      )}
                      <Badge variant="outline" size="sm">
                        {skill.proficiencyLevel}
                      </Badge>
                    </div>
                  </label>
                );
              })}
            </div>

            {typeof onApplyToActiveResume === 'function' ? (
              <div className="rounded-xl border border-border bg-surface p-3 text-xs text-muted flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary-text shrink-0" aria-hidden="true" />
                <span>
                  Target resume: <strong className="text-foreground">{activeResumeTitle || 'Current Resume Draft'}</strong>
                </span>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label htmlFor="target-resume-select" className="block text-xs font-semibold text-foreground">
                  Target Resume
                </label>
                {resumes.length === 0 ? (
                  <p className="text-xs text-muted">
                    No saved resumes yet. Create a resume in the Resume Builder first, then import verified skills anytime.
                  </p>
                ) : (
                  <select
                    id="target-resume-select"
                    value={selectedResumeId}
                    onChange={(e) => setSelectedResumeId(e.target.value)}
                    className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
                  >
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          {verifiedSkills.length > 0 && (resumes.length > 0 || typeof onApplyToActiveResume === 'function') && (
            <Button
              type="button"
              isLoading={applying}
              disabled={selectedSkillIds.length === 0}
              onClick={handleConfirmApply}
            >
              <Award className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Approve &amp; Add to Resume Skills
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
