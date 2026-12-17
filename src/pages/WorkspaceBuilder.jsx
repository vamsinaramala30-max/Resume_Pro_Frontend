import { lazy, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import { isMotionDomAvailable } from '../lib/motionConfig.js';
import {
  User, Target, Briefcase, GraduationCap, Lightbulb, Brain, Award,
  Palette, Sparkles, Loader2, ShieldCheck, ArrowUpDown, FileText, Mail,
  ChevronLeft, ChevronRight, Download, Save, Eye, Edit3,
} from 'lucide-react';
import WorkspaceToolbar from '../components/builder/WorkspaceToolbar.jsx';
import { FloatingContextDock } from '../components/ui/MotionPrimitives.jsx';
import { ErrorBoundary } from '../components/ErrorBoundary.jsx';
import { ErrorState } from '../components/ui/StateViews.jsx';
import PreviewPane from '../components/builder/PreviewPane.jsx';
import BasicsSection from '../components/builder/sections/BasicsSection.jsx';
import SummarySection from '../components/builder/sections/SummarySection.jsx';
import ExperienceSection from '../components/builder/sections/ExperienceSection.jsx';
import EducationSection from '../components/builder/sections/EducationSection.jsx';
import ProjectsSection from '../components/builder/sections/ProjectsSection.jsx';
import SkillsSection from '../components/builder/sections/SkillsSection.jsx';
import CertificationsSection from '../components/builder/sections/CertificationsSection.jsx';
import ExtrasSection from '../components/builder/sections/ExtrasSection.jsx';
import { applyCareerProfileToResume } from '../lib/career/careerHelpers.js';
import {
  DEFAULT_SECTION_ORDER,
  createEmptyResumeV2,
  newSkillGroup,
  syncSkillGroupEntries,
  normalizeResumePayload,
  newCustomSection,
} from '../lib/resume/schemaV2.js';
import { calculateATSScore } from '../lib/atsScore.js';
import { readJSON, writeJSON, STORAGE_KEYS } from '../lib/storage.js';
import { useAuth } from '../lib/authStore.js';
import { useToasts } from '../lib/toastStore.js';
import {
  apiDuplicateResume,
  apiGetResumeById,
  apiSaveResume,
  apiUpdateResume,
} from '../lib/apiResume.js';
import { apiGetCareerProfile } from '../lib/apiCareer.js';
import AddVerifiedSkillsModal from '../components/assessments/AddVerifiedSkillsModal.jsx';
import { apiAIImprove, apiAISummary, apiAISkills, apiAIUsage, apiAIDeterministic, apiUploadAvatar } from '../lib/api.js';
import { applyApprovedSkillSuggestions, splitBulletLines } from '../lib/ai/tailorHelpers.js';
import { getPageDimensions } from '../lib/resumeConfig.js';
import { isPremiumUser } from '../lib/premium.js';
import { useUndoRedo } from '../lib/hooks/useUndoRedo.js';

const DesignSection = lazy(() => import('../components/builder/sections/DesignSection.jsx'));
const SectionOrderPanel = lazy(() => import('../components/resume/SectionOrderPanel.jsx'));
const ATSAnalysisPanel = lazy(() => import('../components/ai/ATSAnalysisPanel.jsx'));
const JobTailoringPanel = lazy(() => import('../components/ai/JobTailoringPanel.jsx'));
const CoverLetterPanel = lazy(() => import('../components/ai/CoverLetterPanel.jsx'));
const VersionHistoryModal = lazy(() => import('../components/resume/VersionHistoryModal.jsx'));
const ShareResumeModal = lazy(() => import('../components/resume/ShareResumeModal.jsx'));
const ImportResumeModal = lazy(() => import('../components/resume/ImportResumeModal.jsx'));
const ImportCareerProfileModal = lazy(() => import('../components/career/ImportCareerProfileModal.jsx'));
const AISuggestionModal = lazy(() => import('../components/ai/AISuggestionModal.jsx'));
const SkillsSuggestionModal = lazy(() => import('../components/ai/SkillsSuggestionModal.jsx'));

const SECTIONS = [
  { id: 'basics', label: 'Basics', icon: User },
  { id: 'summary', label: 'Summary', icon: FileText },
  { id: 'experience', label: 'Experience', icon: Briefcase },
  { id: 'education', label: 'Education', icon: GraduationCap },
  { id: 'projects', label: 'Projects', icon: Lightbulb },
  { id: 'skills', label: 'Skills', icon: Brain },
  { id: 'certifications', label: 'Certifications', icon: Award },
  { id: 'extras', label: 'Extras', icon: Sparkles },
  { id: 'order', label: 'Order', icon: ArrowUpDown },
  { id: 'design', label: 'Design', icon: Palette },
  { id: 'ats', label: 'ATS Check', icon: ShieldCheck },
  { id: 'tailor', label: 'Job Tailor', icon: Target },
  { id: 'coverLetter', label: 'Cover Letter', icon: Mail },
];

function loadInitialEditorState(preferredTemplateId, currentUserId = null) {
  const keys = [
    STORAGE_KEYS.resumeDraftWorkspace,
    STORAGE_KEYS.resumeDraftPremium,
    STORAGE_KEYS.resumeDraftNormal,
    STORAGE_KEYS.resume,
  ];
  for (const key of keys) {
    const saved = readJSON(key, null);
    if (saved && typeof saved === 'object') {
      // Isolate local drafts across different signed-in accounts
      if (saved.ownerUserId && currentUserId && saved.ownerUserId !== currentUserId) {
        continue;
      }
      const rawPayload = saved.data && typeof saved.data === 'object' ? saved.data : saved;
      const savedTitle = typeof saved.title === 'string' && saved.title.trim() ? saved.title : 'My Resume';
      const normalized = normalizeResumePayload(rawPayload, preferredTemplateId || rawPayload.templateId || 'ats');
      if (preferredTemplateId) {
        normalized.meta.design.templateId = preferredTemplateId;
      }
      return { title: savedTitle, data: normalized };
    }
  }
  return {
    title: 'My Resume',
    data: createEmptyResumeV2(preferredTemplateId || 'ats'),
  };
}

export default function WorkspaceBuilder({ initialTab = 'editor', defaultTemplate }) {
  const { id: routeResumeId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const { token, user } = useAuth();
  const { addToast } = useToasts();

  const preferredTemplate = location.state?.templateId || defaultTemplate;

  const [resumeId, setResumeId] = useState(routeResumeId || null);
  const [savedTemplateId, setSavedTemplateId] = useState(null);

  const initialEditorState = useMemo(() => {
    if (location.state?.importedPayload) {
      return {
        title: location.state.importedTitle || 'Imported Resume',
        data: normalizeResumePayload(location.state.importedPayload, preferredTemplate || 'ats'),
      };
    }
    if (location.state?.fresh) {
      return {
        title: 'My Resume',
        data: createEmptyResumeV2(preferredTemplate || 'ats'),
      };
    }
    return loadInitialEditorState(preferredTemplate, user?.id || null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const {
    state: editorState,
    setState: setEditorState,
    undo,
    redo,
    reset: resetHistory,
    canUndo,
    canRedo,
  } = useUndoRedo(initialEditorState, { maxHistory: 60, coalesceMs: 650 });

  const { title, data } = editorState;

  const setData = useCallback(
    (updater, immediate = false) => {
      setEditorState(
        (prev) => ({
          ...prev,
          data: typeof updater === 'function' ? updater(prev.data) : updater,
        }),
        { immediate }
      );
    },
    [setEditorState]
  );

  const setTitle = useCallback(
    (nextTitle) => {
      setEditorState((prev) => ({ ...prev, title: nextTitle }), { immediate: false });
    },
    [setEditorState]
  );

  const [activeSection, setActiveSection] = useState('basics');
  const [mobilePane, setMobilePane] = useState(initialTab === 'preview' ? 'preview' : 'editor');
  const toolbarRef = useRef(null);
  const [toolbarOutOfView, setToolbarOutOfView] = useState(false);

  const [loadingCloud, setLoadingCloud] = useState(Boolean(routeResumeId));
  const [cloudError, setCloudError] = useState('');
  const [syncState, setSyncState] = useState('local'); // 'local' | 'dirty' | 'saving' | 'saved' | 'error'
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [verifiedSkillsModalOpen, setVerifiedSkillsModalOpen] = useState(false);
  const [careerProfile, setCareerProfile] = useState(null);
  const [careerSkillEvidence, setCareerSkillEvidence] = useState(null);

  useEffect(() => {
    const el = toolbarRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setToolbarOutOfView(false);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setToolbarOutOfView(!entry.isIntersecting && entry.boundingClientRect.top < 80);
      },
      { threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loadingCloud, cloudError]);

  useEffect(() => {
    let cancelled = false;
    if (!token) {
      setCareerProfile(null);
      setCareerSkillEvidence(null);
      return;
    }
    apiGetCareerProfile()
      .then((res) => {
        if (!cancelled) {
          setCareerProfile(res?.profile || null);
          setCareerSkillEvidence(res?.skillEvidence || null);
        }
      })
      .catch(() => {
        // Non-blocking best effort enrichment for skills/AI
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const [pdfBusy, setPdfBusy] = useState(false);
  const [docxBusy, setDocxBusy] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [aiBusyKey, setAiBusyKey] = useState('');
  const [aiQuota, setAiQuota] = useState({ usage: null, available: null, loading: false, error: '' });
  const [suggestionModal, setSuggestionModal] = useState({
    open: false,
    title: '',
    subtitle: '',
    originalText: '',
    suggestedText: '',
    explanation: '',
    changes: [],
    busy: false,
    error: '',
    onApprove: null,
    onRegenerate: null,
  });
  const [skillsModal, setSkillsModal] = useState({
    open: false,
    groups: [],
    note: '',
    busy: false,
    error: '',
  });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [careerProfileOpen, setCareerProfileOpen] = useState(false);
  const [fullscreenPreviewOpen, setFullscreenPreviewOpen] = useState(false);
  const [shareMeta, setShareMeta] = useState({ isPublic: false, shareSlug: null });

  const [pageCount, setPageCount] = useState(1);
  const skipNextAutosave = useRef(true);
  const editRevisionRef = useRef(0);
  const savedRevisionRef = useRef(0);
  const latestDraftRef = useRef({ title, data });
  latestDraftRef.current = { title, data };
  const sectionTabRefs = useRef({});
  const cloudGuardRef = useRef({ loadingCloud, cloudError });
  cloudGuardRef.current = { loadingCloud, cloudError };

  const pageSize = data.meta?.design?.pageSize || 'A4';
  const pageDims = useMemo(() => getPageDimensions(pageSize), [pageSize]);

  // Load cloud resume when :id param is present
  useEffect(() => {
    setResumeId(routeResumeId || null);
    setCloudError('');
    if (!routeResumeId || !token) {
      skipNextAutosave.current = true;
      setLoadingCloud(false);
      setSavedTemplateId(null);
      setShareMeta({ isPublic: false, shareSlug: null });
      if (!routeResumeId && location.state?.fresh) {
        resetHistory({
          title: 'My Resume',
          data: createEmptyResumeV2(preferredTemplate || 'ats'),
        });
        setSyncState('local');
      }
      return;
    }

    let active = true;
    setLoadingCloud(true);
    apiGetResumeById({ token, id: routeResumeId })
      .then((res) => {
        if (!active || !res?.resume) return;
        skipNextAutosave.current = true;
        const normalized = normalizeResumePayload(res.resume.payload, res.resume.templateId);
        setSavedTemplateId(res.resume.templateId || normalized.meta?.design?.templateId || 'ats');
        resetHistory({
          title: res.resume.title || 'Untitled Resume',
          data: normalized,
        });
        setShareMeta({
          isPublic: Boolean(res.resume.isPublic),
          shareSlug: res.resume.shareSlug || null,
        });
        setSyncState('saved');
        setLastSavedAt(res.resume.updatedAt ? new Date(res.resume.updatedAt) : new Date());
      })
      .catch((err) => {
        if (active) {
          setCloudError(err?.message || 'Could not load cloud resume.');
          addToast('error', 'Failed to load resume', err?.message || 'Could not load cloud resume.');
        }
      })
      .finally(() => {
        if (active) setLoadingCloud(false);
      });
    return () => {
      active = false;
    };
  }, [routeResumeId, token, addToast, location.state?.fresh, preferredTemplate, resetHistory]);

  // Apply templateId if passed from /templates
  useEffect(() => {
    if (location.state?.templateId) {
      setData(
        (prev) => ({
          ...prev,
          meta: {
            ...prev.meta,
            design: { ...prev.meta.design, templateId: location.state.templateId },
          },
        }),
        true
      );
    }
  }, [location.state?.templateId, setData]);

  // Flush local draft on unmount / pagehide (only when cloud resume is not in loading/error state)
  useEffect(() => {
    const flushLocal = () => {
      if (cloudGuardRef.current.loadingCloud || cloudGuardRef.current.cloudError) return;
      writeJSON(STORAGE_KEYS.resumeDraftWorkspace, {
        ...latestDraftRef.current,
        ownerUserId: user?.id || null,
        savedAt: Date.now(),
      });
    };
    window.addEventListener('pagehide', flushLocal);
    return () => {
      window.removeEventListener('pagehide', flushLocal);
      flushLocal();
    };
  }, [user?.id]);

  // Scroll active section tab into view comfortably when switching via Quick Jump / Next
  useEffect(() => {
    const el = sectionTabRefs.current[activeSection];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
  }, [activeSection]);

  // Global keyboard shortcuts: Undo (Cmd/Ctrl+Z) & Redo (Cmd/Ctrl+Shift+Z or Ctrl+Y)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo]);

  // Warn before closing tab with unsaved cloud edits
  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (resumeId && (syncState === 'saving' || syncState === 'dirty')) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [resumeId, syncState]);

  const performCloudUpdate = useCallback(
    async (nextTitle, nextData) => {
      if (!resumeId || !token) return;
      const targetRevision = editRevisionRef.current;
      setSyncState('saving');
      try {
        await apiUpdateResume({
          token,
          id: resumeId,
          title: nextTitle,
          templateId: nextData.meta?.design?.templateId || 'ats',
          payload: nextData,
        });
        savedRevisionRef.current = Math.max(savedRevisionRef.current, targetRevision);
        // If user edited again while this save was in flight, keep state 'dirty' so newer edits save next
        if (editRevisionRef.current === targetRevision) {
          setSyncState('saved');
          setLastSavedAt(new Date());
        } else {
          setSyncState('dirty');
        }
      } catch {
        setSyncState('error');
      }
    },
    [resumeId, token]
  );

  // Local + Cloud debounced autosave (debounced localStorage writes avoid main-thread stalls on rapid typing)
  useEffect(() => {
    if (loadingCloud || cloudError) return undefined;
    const localTimer = setTimeout(() => {
      writeJSON(STORAGE_KEYS.resumeDraftWorkspace, {
        title,
        data,
        ownerUserId: user?.id || null,
        savedAt: Date.now(),
      });
    }, 350);

    if (skipNextAutosave.current) {
      skipNextAutosave.current = false;
      return () => clearTimeout(localTimer);
    }
    editRevisionRef.current += 1;
    if (!resumeId || !token) {
      setSyncState('local');
      return () => clearTimeout(localTimer);
    }

    setSyncState('dirty');
    const cloudTimer = setTimeout(() => {
      performCloudUpdate(title, data);
    }, 1500);

    return () => {
      clearTimeout(localTimer);
      clearTimeout(cloudTimer);
    };
  }, [data, title, resumeId, token, user?.id, loadingCloud, cloudError, performCloudUpdate]);

  const deferredData = useDeferredValue(data);
  const ats = useMemo(() => calculateATSScore(deferredData), [deferredData]);
  const templateId = data.meta?.design?.templateId || 'ats';

  const updateDesign = (patch, immediate = true) => {
    setData(
      (prev) => ({
        ...prev,
        meta: {
          ...prev.meta,
          design: { ...prev.meta.design, ...patch },
        },
      }),
      immediate
    );
  };

  const setTemplateId = (nextTemplate) => {
    updateDesign({ templateId: nextTemplate }, true);
  };

  const updateBasics = (patch, immediate = false) => {
    setData((prev) => ({ ...prev, basics: { ...prev.basics, ...patch } }), immediate);
  };

  const handleSaveCloud = async () => {
    if (!token) {
      addToast('info', 'Sign in to save', 'Your draft is saved locally. Sign in to sync to the cloud.');
      navigate('/auth', { state: { from: location.pathname } });
      return;
    }

    setSyncState('saving');
    try {
      const resolvedTitle = title.trim() || (data.basics.fullName ? `${data.basics.fullName}'s Resume` : 'Untitled Resume');
      if (resumeId) {
        await apiUpdateResume({
          token,
          id: resumeId,
          title: resolvedTitle,
          templateId,
          payload: data,
          createVersion: true,
        });
        setSyncState('saved');
        setLastSavedAt(new Date());
        addToast('success', 'Saved', 'Resume updated and snapshot saved.');
      } else {
        const res = await apiSaveResume({
          token,
          title: resolvedTitle,
          templateId,
          payload: data,
          premium: false,
        });
        const newId = res?.resume?.id;
        setSyncState('saved');
        setLastSavedAt(new Date());
        addToast('success', 'Saved to Cloud', 'Your resume is now synced to your account.');
        if (newId) {
          skipNextAutosave.current = true;
          setResumeId(newId);
          setSavedTemplateId(res.resume.templateId || templateId);
          navigate(`/builder/${newId}`, { replace: true });
        }
      }
    } catch (err) {
      setSyncState('error');
      if (err?.code === 'SKILL_ASSESSMENT_REQUIRED') {
        if (err?.details) setGateState(err.details);
        addToast(
          'error',
          'Skill Assessment Required',
          err?.message || 'Complete Career Onboarding and pass your required skill assessment before creating your first resume.',
        );
        navigate(err?.details?.redirectTo || '/skills/onboarding');
        return;
      }
      addToast('error', 'Save failed', err?.message || 'Unable to save resume.');
    }
  };

  const handleDuplicate = async () => {
    if (resumeId && token) {
      setDuplicating(true);
      try {
        const res = await apiDuplicateResume({ token, id: resumeId });
        if (res?.resume?.id) {
          addToast('success', 'Resume Duplicated', `Opened copy "${res.resume.title}".`);
          navigate(`/builder/${res.resume.id}`);
        }
      } catch (err) {
        addToast('error', 'Duplicate Failed', err?.message || 'Could not duplicate resume.');
      } finally {
        setDuplicating(false);
      }
      return;
    }

    // Local draft duplication
    const copyTitle = `${title || 'My Resume'} (Copy)`;
    const cloned = normalizeResumePayload(JSON.parse(JSON.stringify(data)), templateId);
    resetHistory({ title: copyTitle, data: cloned });
    addToast('success', 'Draft Duplicated', 'Created an independent local copy.');
  };

  const handleExportPdf = async () => {
    setPdfBusy(true);
    try {
      const { exportResumeToPdf } = await import('../lib/export/pdfExporter.js');
      const res = await exportResumeToPdf(data, { title, templateId });
      addToast('success', 'PDF Exported', `Downloaded ${res.filename} (${res.pageCount} page${res.pageCount === 1 ? '' : 's'}, selectable text).`);
    } catch (err) {
      addToast('error', 'PDF Export Failed', err?.message || 'Unable to generate PDF.');
    } finally {
      setPdfBusy(false);
    }
  };

  const handleExportDocx = async () => {
    setDocxBusy(true);
    try {
      const { exportResumeToDocx } = await import('../lib/export/docxExporter.js');
      const res = await exportResumeToDocx(data, { title, templateId });
      addToast('success', 'DOCX Exported', `Downloaded ${res.filename}`);
    } catch (err) {
      addToast('error', 'DOCX Export Failed', err?.message || 'Unable to generate Word document.');
    } finally {
      setDocxBusy(false);
    }
  };

  const handleImportedPayload = (importedPayload, meta) => {
    const normalized = normalizeResumePayload(importedPayload, templateId);
    const nextTitle =
      normalized.basics?.fullName
        ? `${normalized.basics.fullName}'s Resume`
        : meta?.fileName?.replace(/\.(pdf|docx)$/i, '') || title;
    setEditorState({ title: nextTitle, data: normalized }, { immediate: true });
    setActiveSection('basics');
  };

  const handlePhotoUpload = async (file) => {
    if (!file) return;
    if (!token) {
      addToast('info', 'Sign in required', 'Sign in to upload profile photos to cloud storage.');
      return;
    }
    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (file.type && !allowedTypes.has(file.type.toLowerCase())) {
      addToast('error', 'Unsupported Format', 'Please upload a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      addToast('error', 'File Too Large', 'Profile photo must be 2 MB or smaller.');
      return;
    }
    setUploadingPhoto(true);
    try {
      const res = await apiUploadAvatar(file, token);
      if (res?.url) {
        updateBasics({ photoUrl: res.url, showPhoto: true }, true);
        addToast('success', 'Photo Uploaded', 'Profile photo updated.');
      }
    } catch (err) {
      addToast('error', 'Upload Failed', err?.message || 'Could not upload photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const refreshAiQuota = useCallback(async () => {
    if (!token) return;
    setAiQuota((prev) => ({ ...prev, loading: true, error: '' }));
    try {
      const res = await apiAIUsage();
      setAiQuota({
        usage: res?.usage || null,
        available: res?.available ?? true,
        loading: false,
        error: '',
      });
    } catch (err) {
      setAiQuota((prev) => ({
        ...prev,
        loading: false,
        error: err?.message || 'Unable to load AI quota',
      }));
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      refreshAiQuota();
    }
  }, [token, refreshAiQuota]);

  const updateQuotaFromResponse = useCallback((aiUsage) => {
    if (aiUsage) {
      setAiQuota((prev) => ({ ...prev, usage: aiUsage, available: true, error: '' }));
    }
  }, []);

  const aiQuotaWithRefresh = useMemo(
    () => ({ ...aiQuota, refresh: refreshAiQuota }),
    [aiQuota, refreshAiQuota]
  );

  const renderPanelFallback = useCallback(
    (panelName) =>
      ({ error, onRetry }) => (
        <ErrorState
          title={`${panelName} encountered an issue`}
          message={error?.message || 'Unable to display this panel. Your resume draft remains safe.'}
          onRetry={onRetry}
        />
      ),
    []
  );

  const requireAiAuth = useCallback(() => {
    addToast('info', 'Sign in required', 'Please sign in to use AI features.');
  }, [addToast]);

  const callAiOrDeterministic = useCallback(
    async (llmFn, detAction, detBody) => {
      if (aiQuota?.available === false) {
        return apiAIDeterministic(detAction, detBody);
      }
      try {
        return await llmFn();
      } catch (err) {
        if (err?.code === 'AI_UNAVAILABLE') {
          return apiAIDeterministic(detAction, detBody);
        }
        throw err;
      }
    },
    [aiQuota?.available]
  );

  const handleAiGenerateSummary = async () => {
    if (!token) {
      requireAiAuth();
      return;
    }
    setAiBusyKey('summary');
    setSuggestionModal({
      open: true,
      title: 'Review Generated Summary',
      subtitle: 'Grounded in your existing experience and skills. Edit or approve before applying.',
      originalText: data.summary.content || '',
      suggestedText: '',
      explanation: '',
      changes: [],
      busy: true,
      error: '',
      onRegenerate: handleAiGenerateSummary,
      onApprove: (approvedText) => {
        setData((prev) => ({ ...prev, summary: { content: approvedText } }), true);
        setSuggestionModal((prev) => ({ ...prev, open: false }));
        addToast('success', 'Summary Applied', 'Summary saved to your draft.');
      },
    });
    try {
      const userProfile = {
        name: data.basics.fullName,
        headline: data.basics.headline,
        careerObjective: careerProfile?.careerObjective || '',
        experience: data.experience.slice(0, 3),
        projects: data.projects.slice(0, 2),
        education: data.education.slice(0, 2),
        certifications: data.certifications.slice(0, 4),
        skills: data.skills.flatMap((g) => g.items).slice(0, 18),
        assessedSkills: (careerSkillEvidence?.assessed || []).slice(0, 10),
        targetRole: data.meta.targetRole || careerProfile?.primaryTargetRole || '',
      };
      const res = await callAiOrDeterministic(
        () => apiAISummary(userProfile),
        'summary',
        { userProfile }
      );
      updateQuotaFromResponse(res?.aiUsage);
      setSuggestionModal((prev) => ({
        ...prev,
        busy: false,
        suggestedText: res?.summary || '',
        explanation: res?.limitation ? `${res.rationale || ''} (${res.limitation})`.trim() : (res?.rationale || ''),
      }));
    } catch (err) {
      setSuggestionModal((prev) => ({
        ...prev,
        busy: false,
        error: err?.message || 'Could not generate summary.',
      }));
    } finally {
      setAiBusyKey('');
    }
  };

  const handleAiImproveSummary = async (mode = 'rewrite') => {
    if (!token) {
      requireAiAuth();
      return;
    }
    const original = data.summary.content.trim();
    if (!original) {
      addToast('info', 'Add a summary first', 'Write a draft summary or use Generate Summary.');
      return;
    }
    setAiBusyKey(`improve-summary-${mode}`);
    setSuggestionModal({
      open: true,
      title: mode === 'grammar' ? 'Review Grammar & Clarity Fixes' : 'Review Summary Rewrite',
      subtitle: 'Your current summary is preserved until you click Approve & Apply.',
      originalText: original,
      suggestedText: '',
      explanation: '',
      changes: [],
      busy: true,
      error: '',
      onRegenerate: () => handleAiImproveSummary(mode),
      onApprove: (approvedText) => {
        setData((prev) => ({ ...prev, summary: { content: approvedText } }), true);
        setSuggestionModal((prev) => ({ ...prev, open: false }));
        addToast('success', 'Summary Updated', 'Approved changes applied.');
      },
    });
    try {
      const res = await callAiOrDeterministic(
        () => apiAIImprove(original, 'summary', { targetRole: data.meta.targetRole }, mode),
        'improve',
        { content: original, section: 'summary', mode, context: { targetRole: data.meta.targetRole } }
      );
      updateQuotaFromResponse(res?.aiUsage);
      setSuggestionModal((prev) => ({
        ...prev,
        busy: false,
        suggestedText: res?.improved || '',
        explanation: res?.limitation ? `${res.explanation || ''} (${res.limitation})`.trim() : (res?.explanation || ''),
        changes: res?.changes || [],
      }));
    } catch (err) {
      setSuggestionModal((prev) => ({
        ...prev,
        busy: false,
        error: err?.message || 'Unable to improve summary.',
      }));
    } finally {
      setAiBusyKey('');
    }
  };

  const handleAiImproveExperience = async (index, mode = 'rewrite') => {
    if (!token) {
      requireAiAuth();
      return;
    }
    const item = data.experience[index];
    const text = (item?.bullets || []).filter(Boolean).join('\n') || item?.summary;
    if (!text) {
      addToast('info', 'Add bullets first', 'Enter a draft description or bullets to improve.');
      return;
    }
    setAiBusyKey(`exp-${index}-${mode}`);
    const expTitleMap = {
      grammar: `Grammar Check — ${item.role || `Role #${index + 1}`}`,
      impact: `Impact & Action Verbs — ${item.role || `Role #${index + 1}`}`,
      concise: `Concise Bullets — ${item.role || `Role #${index + 1}`}`,
    };
    setSuggestionModal({
      open: true,
      title: expTitleMap[mode] || `Review Rewrite — ${item.role || `Role #${index + 1}`}`,
      subtitle: 'One bullet per line. Original bullets stay untouched until you approve.',
      originalText: text,
      suggestedText: '',
      explanation: '',
      changes: [],
      busy: true,
      error: '',
      onRegenerate: () => handleAiImproveExperience(index, mode),
      onApprove: (approvedText) => {
        const nextBullets = splitBulletLines(approvedText);
        setData((prev) => {
          const copy = [...prev.experience];
          copy[index] = { ...copy[index], bullets: nextBullets.length ? nextBullets : [approvedText] };
          return { ...prev, experience: copy };
        }, true);
        setSuggestionModal((prev) => ({ ...prev, open: false }));
        addToast('success', 'Experience Updated', 'Approved bullet improvements applied.');
      },
    });
    try {
      const res = await callAiOrDeterministic(
        () => apiAIImprove(text, 'experience', { role: item.role, company: item.company }, mode),
        'improve',
        { content: text, section: 'experience', mode, context: { role: item.role, company: item.company } }
      );
      updateQuotaFromResponse(res?.aiUsage);
      setSuggestionModal((prev) => ({
        ...prev,
        busy: false,
        suggestedText: res?.improved || '',
        explanation: res?.limitation ? `${res.explanation || ''} (${res.limitation})`.trim() : (res?.explanation || ''),
        changes: res?.changes || [],
      }));
    } catch (err) {
      setSuggestionModal((prev) => ({
        ...prev,
        busy: false,
        error: err?.message || 'Unable to improve experience.',
      }));
    } finally {
      setAiBusyKey('');
    }
  };

  const handleAiImproveProject = async (index, mode = 'rewrite') => {
    if (!token) {
      requireAiAuth();
      return;
    }
    const proj = data.projects[index];
    const bulletText = (proj?.bullets || []).filter(Boolean).join('\n');
    const text = bulletText || proj?.description || '';
    if (!text.trim()) {
      addToast('info', 'Add project details first', 'Write a brief description or bullets before running improve.');
      return;
    }
    setAiBusyKey(`proj-${index}-${mode}`);
    const projTitleMap = {
      grammar: `Grammar Check — ${proj.name || `Project #${index + 1}`}`,
      impact: `Impact & Outcome Framing — ${proj.name || `Project #${index + 1}`}`,
    };
    setSuggestionModal({
      open: true,
      title: projTitleMap[mode] || `Review Project Rewrite — ${proj.name || `Project #${index + 1}`}`,
      subtitle: 'Review changes before applying to your project.',
      originalText: text,
      suggestedText: '',
      explanation: '',
      changes: [],
      busy: true,
      error: '',
      onRegenerate: () => handleAiImproveProject(index, mode),
      onApprove: (approvedText) => {
        const lines = splitBulletLines(approvedText);
        setData((prev) => {
          const copy = [...prev.projects];
          if (bulletText || lines.length > 1) {
            copy[index] = { ...copy[index], bullets: lines.length ? lines : [approvedText] };
          } else {
            copy[index] = { ...copy[index], description: approvedText };
          }
          return { ...prev, projects: copy };
        }, true);
        setSuggestionModal((prev) => ({ ...prev, open: false }));
        addToast('success', 'Project Updated', 'Approved project improvements applied.');
      },
    });
    try {
      const res = await callAiOrDeterministic(
        () => apiAIImprove(text, 'projects', { projectName: proj.name, techStack: proj.techStack }, mode),
        'improve',
        { content: text, section: 'projects', mode, context: { projectName: proj.name, techStack: proj.techStack } }
      );
      updateQuotaFromResponse(res?.aiUsage);
      setSuggestionModal((prev) => ({
        ...prev,
        busy: false,
        suggestedText: res?.improved || '',
        explanation: res?.limitation ? `${res.explanation || ''} (${res.limitation})`.trim() : (res?.explanation || ''),
        changes: res?.changes || [],
      }));
    } catch (err) {
      setSuggestionModal((prev) => ({
        ...prev,
        busy: false,
        error: err?.message || 'Unable to improve project.',
      }));
    } finally {
      setAiBusyKey('');
    }
  };

  const handleAiSuggestSkills = async () => {
    if (!token) {
      requireAiAuth();
      return;
    }
    setAiBusyKey('skills');
    setSkillsModal({ open: true, groups: [], note: '', busy: true, error: '' });
    const targetRole = data.meta?.targetRole || data.basics?.headline || '';
    const jobDescription = data.meta?.targetJobDescription || '';
    try {
      const res = await callAiOrDeterministic(
        () => apiAISkills(data, { targetRole, jobDescription }),
        'skills',
        { resumeData: data, targetRole, jobDescription }
      );
      updateQuotaFromResponse(res?.aiUsage);
      setSkillsModal({
        open: true,
        groups: res?.groups || [],
        note: res?.limitation ? `${res.note || ''} (${res.limitation})`.trim() : (res?.note || ''),
        busy: false,
        error: '',
      });
    } catch (err) {
      setSkillsModal((prev) => ({
        ...prev,
        busy: false,
        error: err?.message || 'Unable to suggest skills.',
      }));
    } finally {
      setAiBusyKey('');
    }
  };

  const reorderArrayField = (field, fromIndex, toIndex) => {
    if (fromIndex === toIndex || fromIndex === null || toIndex === null) return;
    setData((prev) => {
      const arr = [...(prev[field] || [])];
      if (fromIndex < 0 || toIndex < 0 || fromIndex >= arr.length || toIndex >= arr.length) return prev;
      const [moved] = arr.splice(fromIndex, 1);
      arr.splice(toIndex, 0, moved);
      return { ...prev, [field]: arr };
    }, true);
  };

  const moveItem = (field, index, dir) => {
    reorderArrayField(field, index, index + dir);
  };

  const addCustomSection = () => {
    const sec = newCustomSection('Volunteering');
    setData((prev) => ({
      ...prev,
      customSections: [...prev.customSections, sec],
      meta: {
        ...prev.meta,
        sectionOrder: [...(prev.meta.sectionOrder || DEFAULT_SECTION_ORDER), `custom:${sec.id}`],
      },
    }), true);
  };

  const removeCustomSection = (secId) => {
    const key = `custom:${secId}`;
    setData((prev) => ({
      ...prev,
      customSections: prev.customSections.filter((s) => s.id !== secId),
      meta: {
        ...prev.meta,
        sectionOrder: (prev.meta.sectionOrder || []).filter((k) => k !== key),
        hiddenSections: (prev.meta.hiddenSections || []).filter((k) => k !== key),
      },
    }), true);
  };

  const updateSectionField = useCallback(
    (field) => (updaterOrValue, immediate = false) => {
      setData(
        (prev) => ({
          ...prev,
          [field]:
            typeof updaterOrValue === 'function'
              ? updaterOrValue(prev[field] || [])
              : updaterOrValue,
        }),
        immediate
      );
    },
    [setData]
  );

  if (loadingCloud) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center gap-3 text-muted">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
        <span>Loading resume workspace...</span>
      </div>
    );
  }

  if (cloudError && routeResumeId) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-2xl border border-rose-500/30 bg-card p-6 text-center space-y-4">
          <h1 className="font-display text-xl font-normal text-foreground">Unable to Load Resume</h1>
          <p className="text-sm text-muted">{cloudError}</p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/resumes')}
              className="rounded-lg border border-border bg-surface px-4 py-2 text-xs font-medium text-foreground"
            >
              Back to My Resumes
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const savedLabel = lastSavedAt
    ? lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';

  const activeIdx = SECTIONS.findIndex((s) => s.id === activeSection);
  const prevSection = activeIdx > 0 ? SECTIONS[activeIdx - 1] : null;
  const nextSection = activeIdx >= 0 && activeIdx < SECTIONS.length - 1 ? SECTIONS[activeIdx + 1] : null;

  const sectionSkeleton = (
    <div className="space-y-4 py-4" aria-busy="true">
      <div className="h-6 w-44 rounded-lg bg-surface-elevated animate-pulse" />
      <div className="h-28 w-full rounded-xl bg-surface-elevated animate-pulse" />
      <div className="h-28 w-full rounded-xl bg-surface-elevated animate-pulse" />
    </div>
  );

  return (
    <div className="w-full pb-12">
      <div ref={toolbarRef}>
        <WorkspaceToolbar
          title={title}
          onTitleChange={setTitle}
          syncState={syncState}
          savedLabel={savedLabel}
          resumeId={resumeId}
          onRetryCloudSave={() => performCloudUpdate(title, data)}
          ats={ats}
          token={token}
          aiQuota={aiQuota}
          onRefreshAiQuota={refreshAiQuota}
          mobilePane={mobilePane}
          onMobilePaneChange={setMobilePane}
          undo={undo}
          redo={redo}
          canUndo={canUndo}
          canRedo={canRedo}
          onOpenImport={() => setImportOpen(true)}
          onOpenCareerProfile={() => setCareerProfileOpen(true)}
          onSaveCloud={handleSaveCloud}
          onDuplicate={handleDuplicate}
          duplicating={duplicating}
          onOpenHistory={() => setHistoryOpen(true)}
          onOpenShare={() => setShareOpen(true)}
          shareMeta={shareMeta}
          onPrint={() => window.print()}
          onExportPdf={handleExportPdf}
          pdfBusy={pdfBusy}
          onExportDocx={handleExportDocx}
          docxBusy={docxBusy}
          user={user}
          onOpenFullscreenPreview={() => setFullscreenPreviewOpen(true)}
        />
      </div>

      {/* Main Split Workspace */}
      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr] items-start">
        {/* LEFT PANE: Structured Editor */}
        <div className={`print-hide ${mobilePane === 'preview' ? 'hidden lg:block' : 'block'} min-w-0 space-y-4 sm:space-y-5`}>
          {/* Quick Section Selector on Extra-Small Mobile */}
          <div className="sm:hidden">
            <label htmlFor="mobile-section-jump" className="sr-only">
              Jump to resume section
            </label>
            <select
              id="mobile-section-jump"
              value={activeSection}
              onChange={(e) => setActiveSection(e.target.value)}
              className="flex min-h-[44px] w-full rounded-xl border border-border bg-card px-3.5 py-2 text-base font-bold text-foreground shadow-card"
            >
              {SECTIONS.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  Section: {sec.label}
                </option>
              ))}
            </select>
          </div>

          {/* Section Navigation Pills (wrappable across mobile & desktop so zero tabs clip or scroll offscreen) */}
          <LayoutGroup id="builder-section-tabs">
            <div
              className="flex flex-wrap gap-1.5"
              role="tablist"
              aria-label="Resume sections"
            >
              {SECTIONS.map((sec) => {
                const Icon = sec.icon;
                const active = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    ref={(node) => {
                      sectionTabRefs.current[sec.id] = node;
                    }}
                    type="button"
                    role="tab"
                    id={`tab-${sec.id}`}
                    aria-selected={active}
                    aria-controls={`panel-${sec.id}`}
                    onClick={() => setActiveSection(sec.id)}
                    className={`relative inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-medium whitespace-nowrap border transition-colors ${
                      active
                        ? 'text-primary-foreground border-primary'
                        : 'bg-card text-muted border-border hover:text-foreground hover:bg-surface-hover'
                    }`}
                  >
                    {active &&
                      (!shouldReduceMotion && isMotionDomAvailable() ? (
                        <motion.span
                          layoutId="builder-section-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute inset-0 rounded-[7px] bg-primary shadow-sm"
                        />
                      ) : (
                        <span className="absolute inset-0 rounded-[7px] bg-primary shadow-sm" />
                      ))}
                    <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="relative z-10">{sec.label}</span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>

          {/* Section Content Panel */}
          <div
            id={`panel-${activeSection}`}
            role="tabpanel"
            aria-labelledby={`tab-${activeSection}`}
            className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-card space-y-5"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/70 font-mono text-[11px] text-muted">
              <span className="text-primary-text">
                SECTION {String(Math.max(1, activeIdx + 1)).padStart(2, '0')} / {String(SECTIONS.length).padStart(2, '0')}
              </span>
              <span>{SECTIONS[activeIdx]?.label || 'Section'}</span>
            </div>
            {activeSection === 'basics' && (
              <BasicsSection
                basics={data.basics}
                onUpdateBasics={updateBasics}
                onPhotoUpload={handlePhotoUpload}
                uploadingPhoto={uploadingPhoto}
              />
            )}

            {activeSection === 'summary' && (
              <SummarySection
                summaryContent={data.summary?.content || ''}
                onChangeSummary={(content) =>
                  setData((p) => ({ ...p, summary: { content } }))
                }
                aiBusyKey={aiBusyKey}
                onAiGenerate={handleAiGenerateSummary}
                onAiImprove={handleAiImproveSummary}
              />
            )}

            {activeSection === 'experience' && (
              <ExperienceSection
                experience={data.experience || []}
                onChange={updateSectionField('experience')}
                onMoveItem={moveItem}
                onReorder={reorderArrayField}
                aiBusyKey={aiBusyKey}
                onAiImproveExperience={handleAiImproveExperience}
              />
            )}

            {activeSection === 'education' && (
              <EducationSection
                education={data.education || []}
                onChange={updateSectionField('education')}
                onMoveItem={moveItem}
                onReorder={reorderArrayField}
              />
            )}

            {activeSection === 'projects' && (
              <ProjectsSection
                projects={data.projects || []}
                onChange={updateSectionField('projects')}
                onMoveItem={moveItem}
                onReorder={reorderArrayField}
                aiBusyKey={aiBusyKey}
                onAiImproveProject={handleAiImproveProject}
              />
            )}

            {activeSection === 'skills' && (
              <SkillsSection
                skills={data.skills || []}
                experience={data.experience || []}
                projects={data.projects || []}
                careerProfile={careerProfile}
                backendSkillEvidence={careerSkillEvidence}
                onChange={updateSectionField('skills')}
                onMoveItem={moveItem}
                aiBusyKey={aiBusyKey}
                onAiSuggestSkills={handleAiSuggestSkills}
                onImportVerifiedSkills={token ? () => setVerifiedSkillsModalOpen(true) : null}
              />
            )}

            {activeSection === 'certifications' && (
              <CertificationsSection
                certifications={data.certifications || []}
                onChange={updateSectionField('certifications')}
                onMoveItem={moveItem}
                onReorder={reorderArrayField}
              />
            )}

            {activeSection === 'extras' && (
              <ExtrasSection
                achievements={data.achievements || []}
                languages={data.languages || []}
                customSections={data.customSections || []}
                onChangeAchievements={updateSectionField('achievements')}
                onChangeLanguages={updateSectionField('languages')}
                onChangeCustomSections={updateSectionField('customSections')}
                onAddCustomSection={addCustomSection}
                onRemoveCustomSection={removeCustomSection}
                onMoveItem={moveItem}
              />
            )}

            {activeSection === 'order' && (
              <Suspense fallback={sectionSkeleton}>
                <SectionOrderPanel
                  sectionOrder={data.meta?.sectionOrder || DEFAULT_SECTION_ORDER}
                  hiddenSections={data.meta?.hiddenSections || []}
                  customSections={data.customSections || []}
                  onChangeOrder={(nextOrder) =>
                    setData(
                      (p) => ({
                        ...p,
                        meta: { ...p.meta, sectionOrder: nextOrder },
                      }),
                      true
                    )
                  }
                  onToggleHidden={(key) =>
                    setData(
                      (p) => {
                        const current = p.meta?.hiddenSections || [];
                        const exists = current.includes(key);
                        const next = exists ? current.filter((k) => k !== key) : [...current, key];
                        return { ...p, meta: { ...p.meta, hiddenSections: next } };
                      },
                      true
                    )
                  }
                  onResetOrder={() =>
                    setData(
                      (p) => ({
                        ...p,
                        meta: {
                          ...p.meta,
                          sectionOrder: [
                            ...DEFAULT_SECTION_ORDER,
                            ...(p.customSections || []).map((s) => `custom:${s.id}`),
                          ],
                          hiddenSections: [],
                        },
                      }),
                      true
                    )
                  }
                />
              </Suspense>
            )}

            {activeSection === 'design' && (
              <Suspense fallback={sectionSkeleton}>
                <DesignSection
                  design={data.meta?.design || {}}
                  templateId={templateId}
                  savedTemplateId={savedTemplateId}
                  pageSize={pageSize}
                  onSelectTemplate={setTemplateId}
                  onUpdateDesign={updateDesign}
                />
              </Suspense>
            )}

            {activeSection === 'ats' && (
              <ErrorBoundary fallback={renderPanelFallback('ATS Analysis')}>
                <Suspense fallback={sectionSkeleton}>
                  <ATSAnalysisPanel
                    data={data}
                    ats={ats}
                    user={user}
                    token={token}
                    aiQuota={aiQuotaWithRefresh}
                    onUpdateTargetMeta={(patch) =>
                      setData((p) => ({ ...p, meta: { ...(p?.meta || {}), ...patch } }))
                    }
                    onQuotaUpdate={updateQuotaFromResponse}
                    onRequireAuth={requireAiAuth}
                  />
                </Suspense>
              </ErrorBoundary>
            )}

            {activeSection === 'tailor' && (
              <ErrorBoundary fallback={renderPanelFallback('Job Tailoring')}>
                <Suspense fallback={sectionSkeleton}>
                  <JobTailoringPanel
                    data={data}
                    user={user}
                    token={token}
                    aiQuota={aiQuotaWithRefresh}
                    onUpdateTargetMeta={(patch) =>
                      setData((p) => ({ ...p, meta: { ...(p?.meta || {}), ...patch } }))
                    }
                    onApplyTailoredResume={(updatedResume, count) => {
                      setData(updatedResume, true);
                      addToast('success', 'Tailoring Applied', `Applied ${count} approved change(s) to your resume.`);
                    }}
                    onQuotaUpdate={updateQuotaFromResponse}
                    onRequireAuth={requireAiAuth}
                  />
                </Suspense>
              </ErrorBoundary>
            )}

            {activeSection === 'coverLetter' && (
              <ErrorBoundary fallback={renderPanelFallback('Cover Letter')}>
                <Suspense fallback={sectionSkeleton}>
                  <CoverLetterPanel
                    data={data}
                    resumeId={resumeId}
                    user={user}
                    token={token}
                    aiQuota={aiQuotaWithRefresh}
                    onQuotaUpdate={updateQuotaFromResponse}
                    onRequireAuth={requireAiAuth}
                    addToast={addToast}
                  />
                </Suspense>
              </ErrorBoundary>
            )}

            {/* Mobile/Desktop Section Stepper Footer */}
            <div className="pt-4 border-t border-border/80 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={!prevSection}
                onClick={() => prevSection && setActiveSection(prevSection.id)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-semibold text-foreground hover:bg-surface-hover disabled:opacity-35 transition"
              >
                <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{prevSection ? prevSection.label : 'Start'}</span>
              </button>

              <span className="text-[11px] font-semibold text-muted">
                {activeIdx + 1} / {SECTIONS.length}
              </span>

              <button
                type="button"
                disabled={!nextSection}
                onClick={() => nextSection && setActiveSection(nextSection.id)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-semibold text-foreground hover:bg-surface-hover disabled:opacity-35 transition"
              >
                <span className="truncate">{nextSection ? nextSection.label : 'Done'}</span>
                <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT PANE: Responsive Live Multi-Page Preview + Fullscreen Mode */}
        <ErrorBoundary fallback={renderPanelFallback('Resume Preview')}>
          <PreviewPane
            data={data}
            templateId={templateId}
            pageDims={pageDims}
            pageCount={pageCount}
            onPageCountChange={setPageCount}
            mobilePane={mobilePane}
            fullscreenOpen={fullscreenPreviewOpen}
            onOpenFullscreen={() => setFullscreenPreviewOpen(true)}
            onCloseFullscreen={() => setFullscreenPreviewOpen(false)}
            onExportPdf={handleExportPdf}
            pdfBusy={pdfBusy}
            onPrint={() => window.print()}
          />
        </ErrorBoundary>
      </div>

      {/* Lazy-Loaded Modals */}
      {historyOpen && (
        <Suspense fallback={null}>
          <VersionHistoryModal
            open={historyOpen}
            onClose={() => setHistoryOpen(false)}
            resumeId={resumeId}
            token={token}
            user={user}
            title={title}
            templateId={templateId}
            currentData={data}
            onRestored={(restored) => {
              skipNextAutosave.current = true;
              resetHistory({
                title: restored.title || 'Untitled Resume',
                data: normalizeResumePayload(restored.payload, restored.templateId),
              });
              setSyncState('saved');
              setLastSavedAt(new Date());
            }}
          />
        </Suspense>
      )}

      {shareOpen && (
        <Suspense fallback={null}>
          <ShareResumeModal
            open={shareOpen}
            onClose={() => setShareOpen(false)}
            resumeId={resumeId}
            token={token}
            isPublic={shareMeta.isPublic}
            shareSlug={shareMeta.shareSlug}
            onShareUpdated={(next) => setShareMeta(next)}
          />
        </Suspense>
      )}

      {importOpen && (
        <Suspense fallback={null}>
          <ImportResumeModal
            open={importOpen}
            onClose={() => setImportOpen(false)}
            onImported={handleImportedPayload}
            token={token}
          />
        </Suspense>
      )}

      {careerProfileOpen && (
        <Suspense fallback={null}>
          <ImportCareerProfileModal
            open={careerProfileOpen}
            onClose={() => setCareerProfileOpen(false)}
            token={token}
            onApply={(profile, opts) => {
              setData((prev) => applyCareerProfileToResume(prev, profile, { ...opts, user }), true);
              addToast('success', 'Applied Career Profile', 'Selected Career Profile entries added to this resume snapshot.');
            }}
          />
        </Suspense>
      )}

      {suggestionModal.open && (
        <Suspense fallback={null}>
          <AISuggestionModal
            open={suggestionModal.open}
            title={suggestionModal.title}
            subtitle={suggestionModal.subtitle}
            originalText={suggestionModal.originalText}
            suggestedText={suggestionModal.suggestedText}
            explanation={suggestionModal.explanation}
            changes={suggestionModal.changes}
            busy={suggestionModal.busy}
            error={suggestionModal.error}
            onRegenerate={suggestionModal.onRegenerate}
            onApprove={suggestionModal.onApprove}
            onClose={() => setSuggestionModal((prev) => ({ ...prev, open: false }))}
          />
        </Suspense>
      )}

      {skillsModal.open && (
        <Suspense fallback={null}>
          <SkillsSuggestionModal
            open={skillsModal.open}
            groups={skillsModal.groups}
            note={skillsModal.note}
            busy={skillsModal.busy}
            error={skillsModal.error}
            onRetry={handleAiSuggestSkills}
            onApply={(approvedByCategory) => {
              setData((prev) => applyApprovedSkillSuggestions(prev, approvedByCategory), true);
              setSkillsModal((prev) => ({ ...prev, open: false }));
              addToast('success', 'Skills Added', 'Approved skills added to your resume.');
            }}
            onClose={() => setSkillsModal((prev) => ({ ...prev, open: false }))}
          />
        </Suspense>
      )}

      {verifiedSkillsModalOpen && (
        <AddVerifiedSkillsModal
          open={verifiedSkillsModalOpen}
          onClose={() => setVerifiedSkillsModalOpen(false)}
          activeResumeId={resumeId || 'draft'}
          activeResumeTitle={title || 'Current Resume'}
          onApplyToActiveResume={(chosenObjects) => {
            setData((prev) => {
              const groups = [...(prev.skills || [])];
              const existingTokens = new Set(
                groups.flatMap((g) => (g.items || []).map((s) => String(s).trim().toLowerCase()))
              );
              const byCat = new Map();
              for (const item of chosenObjects) {
                const tokenKey = String(item.name || '').trim().toLowerCase();
                if (!tokenKey || existingTokens.has(tokenKey)) continue;
                const cat = item.categoryName || 'Verified Skills';
                if (!byCat.has(cat)) byCat.set(cat, []);
                byCat.get(cat).push(item.name);
              }
              for (const [cat, names] of byCat.entries()) {
                const idx = groups.findIndex(
                  (g) => String(g.category || '').trim().toLowerCase() === cat.toLowerCase()
                );
                if (idx >= 0) {
                  groups[idx] = syncSkillGroupEntries(groups[idx], [...(groups[idx].items || []), ...names]);
                } else {
                  groups.push(syncSkillGroupEntries(newSkillGroup(cat), names));
                }
              }
              return { ...prev, skills: groups };
            }, true);
          }}
        />
      )}

      <FloatingContextDock
        visible={toolbarOutOfView}
        ariaLabel="Builder quick toolbar"
        className="print-hide"
      >
        <button
          type="button"
          onClick={() => setActiveSection('ats')}
          title="Open ATS readiness check"
          className="inline-flex min-h-[34px] items-center gap-1 sm:gap-1.5 rounded-full px-2 sm:px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface transition-colors cursor-pointer whitespace-nowrap"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-primary-text shrink-0" aria-hidden="true" />
          <span className="hidden min-[380px]:inline">ATS</span>
          <span className="font-mono tabular-nums text-primary-text">{ats?.total ?? 0}%</span>
        </button>

        <span className="hidden min-[360px]:block h-4 w-px bg-border shrink-0" aria-hidden="true" />

        <button
          type="button"
          onClick={() => setMobilePane((prev) => (prev === 'preview' ? 'editor' : 'preview'))}
          aria-label={mobilePane === 'preview' ? 'Switch to editor' : 'Switch to preview'}
          className="lg:hidden inline-flex min-h-[34px] items-center gap-1 sm:gap-1.5 rounded-full px-2 sm:px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface transition-colors cursor-pointer whitespace-nowrap"
        >
          {mobilePane === 'preview' ? (
            <>
              <Edit3 className="h-3.5 w-3.5 text-primary-text shrink-0" aria-hidden="true" />
              <span className="hidden min-[390px]:inline">Edit</span>
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5 text-primary-text shrink-0" aria-hidden="true" />
              <span className="hidden min-[390px]:inline">Preview</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleSaveCloud}
          disabled={syncState === 'saving'}
          aria-label="Save resume to cloud"
          className="inline-flex min-h-[34px] items-center gap-1 sm:gap-1.5 rounded-full border border-border bg-surface px-2 sm:px-2.5 py-1 text-xs font-medium text-foreground hover:border-primary/40 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
        >
          {syncState === 'saving' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary-text shrink-0" aria-hidden="true" />
          ) : (
            <Save className="h-3.5 w-3.5 text-primary-text shrink-0" aria-hidden="true" />
          )}
          <span className="hidden min-[360px]:inline">
            {syncState === 'saving' ? 'Saving' : 'Save'}
          </span>
        </button>

        <button
          type="button"
          onClick={handleExportPdf}
          disabled={pdfBusy}
          aria-label="Export PDF"
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
        >
          {pdfBusy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
          ) : (
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{pdfBusy ? 'PDF...' : 'PDF'}</span>
        </button>
      </FloatingContextDock>
    </div>
  );
}
