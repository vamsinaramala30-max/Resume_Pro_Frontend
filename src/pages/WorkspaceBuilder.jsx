import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  User, Target, Briefcase, GraduationCap, Lightbulb, Brain, Award,
  Palette, Sparkles, Save, Download, Printer, Plus, Trash2, Check,
  Loader2, Eye, Edit3, Cloud, Upload, ShieldCheck, Wand2, ChevronUp, ChevronDown,
  History, Share2, Undo2, Redo2, Copy, ArrowUpDown, FileText, FileUp,
  RefreshCw, GripVertical, Link2, Mail, UserCheck,
} from 'lucide-react';
import ResumePrintable from '../components/resume/ResumePrintable.jsx';
import TemplateSelector from '../components/TemplateSelector.jsx';
import VersionHistoryModal from '../components/resume/VersionHistoryModal.jsx';
import ShareResumeModal from '../components/resume/ShareResumeModal.jsx';
import ImportResumeModal from '../components/resume/ImportResumeModal.jsx';
import ImportCareerProfileModal from '../components/career/ImportCareerProfileModal.jsx';
import { applyCareerProfileToResume } from '../lib/career/careerHelpers.js';
import SectionOrderPanel from '../components/resume/SectionOrderPanel.jsx';
import TagInput from '../components/resume/TagInput.jsx';
import AISuggestionModal from '../components/ai/AISuggestionModal.jsx';
import SkillsSuggestionModal from '../components/ai/SkillsSuggestionModal.jsx';
import ATSAnalysisPanel from '../components/ai/ATSAnalysisPanel.jsx';
import JobTailoringPanel from '../components/ai/JobTailoringPanel.jsx';
import CoverLetterPanel from '../components/ai/CoverLetterPanel.jsx';
import AIQuotaBadge from '../components/ai/AIQuotaBadge.jsx';
import {
  DEFAULT_SECTION_ORDER,
  createEmptyResumeV2,
  normalizeResumePayload,
  newExperienceItem,
  newEducationItem,
  newProjectItem,
  newCertificationItem,
  newAchievementItem,
  newLanguageItem,
  newCustomSection,
  newSkillGroup,
  syncSkillGroupEntries,
  makeId,
} from '../lib/resume/schemaV2.js';
import { calculateATSScore, getScoreColor } from '../lib/atsScore.js';
import { readJSON, writeJSON, STORAGE_KEYS } from '../lib/storage.js';
import { useAuth } from '../lib/authStore.js';
import { useToasts } from '../lib/toastStore.js';
import {
  apiDuplicateResume,
  apiGetResumeById,
  apiSaveResume,
  apiUpdateResume,
} from '../lib/apiResume.js';
import { apiAIImprove, apiAISummary, apiAISkills, apiAIUsage, apiUploadAvatar } from '../lib/api.js';
import { applyApprovedSkillSuggestions, splitBulletLines } from '../lib/ai/tailorHelpers.js';
import { MM_TO_PX, getPageDimensions } from '../lib/resumeConfig.js';
import { isPremiumUser } from '../lib/premium.js';
import { useUndoRedo } from '../lib/hooks/useUndoRedo.js';

const SECTIONS = [
  { id: 'basics', label: 'Basics', icon: User },
  { id: 'summary', label: 'Summary', icon: FileText },
  { id: 'experience', label: 'Experience', icon: Briefcase },
  { id: 'education', label: 'Education', icon: GraduationCap },
  { id: 'projects', label: 'Projects', icon: Lightbulb },
  { id: 'skills', label: 'Skills', icon: Brain },
  { id: 'extras', label: 'Extras', icon: Award },
  { id: 'order', label: 'Order', icon: ArrowUpDown },
  { id: 'design', label: 'Design', icon: Palette },
  { id: 'ats', label: 'ATS Check', icon: ShieldCheck },
  { id: 'tailor', label: 'Job Tailor', icon: Target },
  { id: 'coverLetter', label: 'Cover Letter', icon: Mail },
];

const ACCENT_SWATCHES = ['#1e3a8a', '#0f172a', '#c5a059', '#2563eb', '#6d28d9', '#d97706', '#059669', '#be123c'];

function loadInitialEditorState(preferredTemplateId) {
  const keys = [
    STORAGE_KEYS.resumeDraftWorkspace,
    STORAGE_KEYS.resumeDraftPremium,
    STORAGE_KEYS.resumeDraftNormal,
    STORAGE_KEYS.resume,
  ];
  for (const key of keys) {
    const saved = readJSON(key, null);
    if (saved && typeof saved === 'object') {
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
    return loadInitialEditorState(preferredTemplate);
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

  const [loadingCloud, setLoadingCloud] = useState(Boolean(routeResumeId));
  const [cloudError, setCloudError] = useState('');
  const [syncState, setSyncState] = useState('local'); // 'local' | 'dirty' | 'saving' | 'saved' | 'error'
  const [lastSavedAt, setLastSavedAt] = useState(null);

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
  const [shareMeta, setShareMeta] = useState({ isPublic: false, shareSlug: null });

  const previewContainerRef = useRef(null);
  const [previewScale, setPreviewScale] = useState(0.58);
  const [zoomMode, setZoomMode] = useState('fit'); // 'fit' | '0.75' | '1'
  const [pageCount, setPageCount] = useState(1);
  const skipNextAutosave = useRef(true);
  const dragStateRef = useRef({ field: null, fromIndex: null });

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

  // Responsive preview scaling
  useEffect(() => {
    if (zoomMode !== 'fit') {
      setPreviewScale(Number(zoomMode));
      return;
    }
    const el = previewContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const pagePx = pageDims.widthMm * MM_TO_PX;
    const ro = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect?.width;
      if (width) {
        setPreviewScale(Math.min(1, Math.max(0.32, (width - 20) / pagePx)));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [mobilePane, pageDims.widthMm, zoomMode]);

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
      setSyncState('saving');
      try {
        await apiUpdateResume({
          token,
          id: resumeId,
          title: nextTitle,
          templateId: nextData.meta?.design?.templateId || 'ats',
          payload: nextData,
        });
        setSyncState('saved');
        setLastSavedAt(new Date());
      } catch {
        setSyncState('error');
      }
    },
    [resumeId, token]
  );

  // Local + Cloud debounced autosave
  useEffect(() => {
    writeJSON(STORAGE_KEYS.resumeDraftWorkspace, {
      title,
      data,
      savedAt: Date.now(),
    });
    if (skipNextAutosave.current) {
      skipNextAutosave.current = false;
      return;
    }
    if (!resumeId || !token) {
      setSyncState('local');
      return;
    }

    setSyncState('dirty');
    const timer = setTimeout(() => {
      performCloudUpdate(title, data);
    }, 1500);

    return () => clearTimeout(timer);
  }, [data, title, resumeId, token, performCloudUpdate]);

  const ats = useMemo(() => calculateATSScore(data), [data]);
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

  const requireAiAuth = useCallback(() => {
    addToast('info', 'Sign in required', 'Please sign in to use AI features.');
  }, [addToast]);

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
        addToast('success', 'Summary Applied', 'AI summary saved to your draft.');
      },
    });
    try {
      const res = await apiAISummary({
        name: data.basics.fullName,
        headline: data.basics.headline,
        experience: data.experience.slice(0, 3),
        projects: data.projects.slice(0, 2),
        skills: data.skills.flatMap((g) => g.items).slice(0, 18),
        targetRole: data.meta.targetRole,
      });
      updateQuotaFromResponse(res?.aiUsage);
      setSuggestionModal((prev) => ({
        ...prev,
        busy: false,
        suggestedText: res?.summary || '',
        explanation: res?.rationale || '',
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
      addToast('info', 'Add a summary first', 'Write a draft summary or use Generate with AI.');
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
        addToast('success', 'Summary Updated', 'Approved AI changes applied.');
      },
    });
    try {
      const res = await apiAIImprove(original, 'summary', { targetRole: data.meta.targetRole }, mode);
      updateQuotaFromResponse(res?.aiUsage);
      setSuggestionModal((prev) => ({
        ...prev,
        busy: false,
        suggestedText: res?.improved || '',
        explanation: res?.explanation || '',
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
      addToast('info', 'Add bullets first', 'Enter a draft description or bullets to improve with AI.');
      return;
    }
    setAiBusyKey(`exp-${index}-${mode}`);
    setSuggestionModal({
      open: true,
      title: mode === 'grammar' ? `Grammar Check — ${item.role || `Role #${index + 1}`}` : `Review AI Rewrite — ${item.role || `Role #${index + 1}`}`,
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
      const res = await apiAIImprove(text, 'experience', { role: item.role, company: item.company }, mode);
      updateQuotaFromResponse(res?.aiUsage);
      setSuggestionModal((prev) => ({
        ...prev,
        busy: false,
        suggestedText: res?.improved || '',
        explanation: res?.explanation || '',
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
      addToast('info', 'Add project details first', 'Write a brief description or bullets before running AI improve.');
      return;
    }
    setAiBusyKey(`proj-${index}-${mode}`);
    setSuggestionModal({
      open: true,
      title: mode === 'grammar' ? `Grammar Check — ${proj.name || `Project #${index + 1}`}` : `Review Project Rewrite — ${proj.name || `Project #${index + 1}`}`,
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
      const res = await apiAIImprove(text, 'projects', { projectName: proj.name, techStack: proj.techStack }, mode);
      updateQuotaFromResponse(res?.aiUsage);
      setSuggestionModal((prev) => ({
        ...prev,
        busy: false,
        suggestedText: res?.improved || '',
        explanation: res?.explanation || '',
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
    try {
      const res = await apiAISkills(data, {
        targetRole: data.meta?.targetRole || data.basics?.headline || '',
        jobDescription: data.meta?.targetJobDescription || '',
      });
      updateQuotaFromResponse(res?.aiUsage);
      setSkillsModal({
        open: true,
        groups: res?.groups || [],
        note: res?.note || '',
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
        <div className="max-w-md w-full rounded-3xl border border-rose-500/30 bg-card p-6 text-center space-y-4">
          <h1 className="text-lg font-bold text-foreground">Unable to Load Resume</h1>
          <p className="text-sm text-muted">{cloudError}</p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/resumes')}
              className="rounded-xl border border-border bg-surface-elevated px-4 py-2 text-xs font-bold text-foreground"
            >
              Back to My Resumes
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const savedLabel = lastSavedAt
    ? `Saved ${lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    : 'Cloud Synced';

  return (
    <div className="w-full pb-12">
      {/* Workspace Header Toolbar */}
      <div className="print-hide mb-6 rounded-2xl border border-border bg-card p-4 shadow-card space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-label="Resume title"
              placeholder="Untitled Resume"
              className="text-lg font-black text-foreground bg-transparent border-b border-transparent focus:border-primary outline-none px-1 py-0.5 min-w-[160px] flex-1 max-w-sm"
            />
            <span
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold shrink-0 ${
                syncState === 'error'
                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-500'
                  : syncState === 'saving' || syncState === 'dirty'
                  ? 'border-amber-500/30 bg-amber-500/10 text-amber-500'
                  : 'border-border bg-surface-elevated text-muted'
              }`}
            >
              <Cloud className="h-3.5 w-3.5 text-primary" />
              {syncState === 'saving'
                ? 'Saving...'
                : syncState === 'dirty'
                ? 'Unsaved changes'
                : syncState === 'saved'
                ? savedLabel
                : syncState === 'error'
                ? 'Sync Error'
                : 'Draft Local'}
            </span>
            {syncState === 'error' && resumeId && (
              <button
                type="button"
                onClick={() => performCloudUpdate(title, data)}
                className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-1 text-[11px] font-bold text-rose-500 hover:bg-rose-500/25"
              >
                <RefreshCw className="h-3 w-3" /> Retry
              </button>
            )}
            <span
              className="inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold shrink-0"
              style={{ color: getScoreColor(ats.total), backgroundColor: `${getScoreColor(ats.total)}15` }}
            >
              ATS {ats.total}% ({ats.grade})
            </span>
            {token && (
              <AIQuotaBadge
                usage={aiQuota.usage}
                available={aiQuota.available}
                loading={aiQuota.loading}
                error={aiQuota.error}
                onRefresh={refreshAiQuota}
                compact
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Mobile / Tablet Pane Switcher */}
            <div className="flex lg:hidden rounded-xl border border-border bg-surface-elevated p-0.5 mr-auto">
              <button
                type="button"
                onClick={() => setMobilePane('editor')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 ${
                  mobilePane === 'editor' ? 'bg-primary text-primary-foreground' : 'text-muted'
                }`}
              >
                <Edit3 className="h-3.5 w-3.5" /> Edit
              </button>
              <button
                type="button"
                onClick={() => setMobilePane('preview')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 ${
                  mobilePane === 'preview' ? 'bg-primary text-primary-foreground' : 'text-muted'
                }`}
              >
                <Eye className="h-3.5 w-3.5" /> Preview
              </button>
            </div>

            {/* Undo / Redo */}
            <div className="inline-flex rounded-xl border border-border bg-surface-elevated p-0.5">
              <button
                type="button"
                onClick={undo}
                disabled={!canUndo}
                title="Undo (Ctrl/Cmd + Z)"
                aria-label="Undo"
                className="p-2 rounded-lg text-foreground hover:bg-surface-hover disabled:opacity-35 transition"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={redo}
                disabled={!canRedo}
                title="Redo (Ctrl/Cmd + Shift + Z)"
                aria-label="Redo"
                className="p-2 rounded-lg text-foreground hover:bg-surface-hover disabled:opacity-35 transition"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition"
              title="Import existing PDF or DOCX resume"
            >
              <FileUp className="h-3.5 w-3.5 text-primary" />
              <span className="hidden sm:inline">Import</span>
            </button>

            {token && (
              <button
                type="button"
                onClick={() => setCareerProfileOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition"
                title="Pull verified details from your Career Profile"
              >
                <UserCheck className="h-3.5 w-3.5 text-primary" />
                <span className="hidden xl:inline">From Profile</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSaveCloud}
              disabled={syncState === 'saving'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition"
            >
              {syncState === 'saving' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5 text-primary" />
              )}
              {resumeId && isPremiumUser(user) ? 'Save Snapshot' : 'Save to Cloud'}
            </button>

            <button
              type="button"
              onClick={handleDuplicate}
              disabled={duplicating}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition disabled:opacity-50"
              title="Duplicate resume"
            >
              {duplicating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Copy className="h-3.5 w-3.5 text-primary" />}
              <span className="hidden xl:inline">Duplicate</span>
            </button>

            {resumeId && token ? (
              <>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition"
                  title="Version history"
                >
                  <History className="h-3.5 w-3.5 text-primary" />
                  <span className="hidden xl:inline">History</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    shareMeta.isPublic
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500'
                      : 'border-border bg-surface-elevated text-foreground hover:bg-surface-hover'
                  }`}
                  title="Share public link"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span className="hidden xl:inline">{shareMeta.isPublic ? 'Shared' : 'Share'}</span>
                </button>
              </>
            ) : null}

            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition"
              title="Print"
            >
              <Printer className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={handleExportDocx}
              disabled={docxBusy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition disabled:opacity-60"
              title="Export Word (.docx)"
            >
              {docxBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5 text-primary" />}
              <span>DOCX</span>
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              disabled={pdfBusy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110 transition disabled:opacity-60"
            >
              {pdfBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              {pdfBusy ? 'Generating...' : 'PDF'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr] items-start">
        {/* LEFT PANE: Structured Editor */}
        <div className={`print-hide ${mobilePane === 'preview' ? 'hidden lg:block' : 'block'} space-y-5`}>
          {/* Section Navigation Pills */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar" role="tablist" aria-label="Resume sections">
            {SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const active = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveSection(sec.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap border transition ${
                    active
                      ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                      : 'bg-card text-muted border-border hover:text-foreground hover:bg-surface-elevated'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {sec.label}
                </button>
              );
            })}
          </div>

          {/* Section Content Panel */}
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-card space-y-5">
            {activeSection === 'basics' && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold text-foreground">Personal &amp; Contact Details</h2>

                <div className="flex items-center gap-4 p-3 rounded-xl bg-surface-elevated border border-border">
                  <div className="w-16 h-16 rounded-xl bg-background border border-border overflow-hidden flex items-center justify-center shrink-0">
                    {data.basics.photoUrl ? (
                      <img src={data.basics.photoUrl} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-6 h-6 text-muted" />
                    )}
                  </div>
                  <div className="flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground cursor-pointer hover:brightness-110">
                        {uploadingPhoto ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                        {uploadingPhoto ? 'Uploading...' : 'Upload Photo'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          disabled={uploadingPhoto}
                          onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
                        />
                      </label>
                      {data.basics.photoUrl && (
                        <>
                          <label className="inline-flex items-center gap-1.5 text-xs text-muted cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(data.basics.showPhoto)}
                              onChange={(e) => updateBasics({ showPhoto: e.target.checked }, true)}
                              className="accent-primary"
                            />
                            Show on resume
                          </label>
                          <button
                            type="button"
                            onClick={() => updateBasics({ photoUrl: '', showPhoto: false }, true)}
                            className="text-xs font-semibold text-rose-500 hover:underline"
                          >
                            Remove
                          </button>
                        </>
                      )}
                    </div>
                    <p className="text-[11px] text-muted">Photos are hidden on ATS Classic templates for best parser compatibility.</p>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  {[
                    { key: 'fullName', label: 'Full Name *', placeholder: 'e.g. Priya Nair' },
                    { key: 'headline', label: 'Target Title / Headline', placeholder: 'e.g. Senior Full-Stack Engineer' },
                    { key: 'email', label: 'Email *', placeholder: 'priya@example.com', type: 'email' },
                    { key: 'phone', label: 'Phone *', placeholder: '+91 98765 43210' },
                    { key: 'location', label: 'Location', placeholder: 'Bengaluru, India' },
                    { key: 'linkedin', label: 'LinkedIn URL', placeholder: 'linkedin.com/in/priyanair' },
                    { key: 'github', label: 'GitHub URL', placeholder: 'github.com/priyanair' },
                    { key: 'website', label: 'Portfolio / Website', placeholder: 'https://priyanair.dev' },
                  ].map((f) => (
                    <div key={f.key}>
                      <label className="block text-[11px] font-semibold text-muted uppercase tracking-wider mb-1.5">
                        {f.label}
                      </label>
                      <input
                        type={f.type || 'text'}
                        value={data.basics[f.key] || ''}
                        onChange={(e) => updateBasics({ [f.key]: e.target.value })}
                        placeholder={f.placeholder}
                        className="w-full rounded-xl bg-background border border-border px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
                      />
                    </div>
                  ))}
                </div>

                {/* Custom Links */}
                <div className="pt-2 border-t border-border space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                      <Link2 className="h-3.5 w-3.5 text-primary" /> Custom Links
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateBasics(
                          { links: [...(data.basics.links || []), { id: makeId(), label: '', url: '' }] },
                          true
                        )
                      }
                      className="text-xs font-bold text-primary inline-flex items-center gap-1"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Link
                    </button>
                  </div>
                  {(data.basics.links || []).map((lnk, idx) => (
                    <div key={lnk.id || idx} className="grid sm:grid-cols-[0.4fr_1fr_auto] gap-2">
                      <input
                        placeholder="Label (e.g. Dribbble)"
                        value={lnk.label || ''}
                        onChange={(e) => {
                          const links = [...(data.basics.links || [])];
                          links[idx] = { ...lnk, label: e.target.value };
                          updateBasics({ links });
                        }}
                        className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground"
                      />
                      <input
                        placeholder="https://..."
                        value={lnk.url || ''}
                        onChange={(e) => {
                          const links = [...(data.basics.links || [])];
                          links[idx] = { ...lnk, url: e.target.value };
                          updateBasics({ links });
                        }}
                        className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateBasics(
                            { links: (data.basics.links || []).filter((_, i) => i !== idx) },
                            true
                          )
                        }
                        aria-label="Remove link"
                        className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-lg"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeSection === 'summary' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h2 className="text-lg font-bold text-foreground">Professional Summary</h2>
                    <p className="text-xs text-muted">2–4 crisp sentences highlighting experience and measurable impact.</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleAiGenerateSummary}
                      disabled={Boolean(aiBusyKey)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-primary hover:bg-surface-hover disabled:opacity-50"
                    >
                      {aiBusyKey === 'summary' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                      Generate with AI
                    </button>
                    {data.summary.content.trim() && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleAiImproveSummary('rewrite')}
                          disabled={Boolean(aiBusyKey)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-foreground hover:bg-surface-hover disabled:opacity-50"
                        >
                          {aiBusyKey === 'improve-summary-rewrite' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                          Rewrite
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAiImproveSummary('grammar')}
                          disabled={Boolean(aiBusyKey)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-foreground hover:bg-surface-hover disabled:opacity-50"
                        >
                          {aiBusyKey === 'improve-summary-grammar' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5 text-primary" />}
                          Fix Grammar
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <textarea
                  rows={6}
                  value={data.summary.content}
                  onChange={(e) => setData((p) => ({ ...p, summary: { content: e.target.value } }))}
                  placeholder="Results-driven software engineer with 4+ years building..."
                  className="w-full rounded-xl bg-background border border-border p-3.5 text-sm text-foreground outline-none focus:border-primary"
                />
                <div className="text-[11px] text-muted text-right">
                  {data.summary.content.trim().split(/\s+/).filter(Boolean).length} words
                </div>
              </div>
            )}

            {activeSection === 'experience' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-foreground">Work Experience</h2>
                    <p className="text-xs text-muted">Drag or move roles, add location/employment type, and quantify achievements.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setData((p) => ({ ...p, experience: [...p.experience, newExperienceItem()] }), true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Role
                  </button>
                </div>

                {data.experience.length === 0 ? (
                  <p className="text-sm text-muted py-6 text-center border border-dashed border-border rounded-xl">
                    No experience entries yet. Click &ldquo;Add Role&rdquo; to add work history or internships.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {data.experience.map((exp, idx) => (
                      <div
                        key={exp.id}
                        draggable
                        onDragStart={() => {
                          dragStateRef.current = { field: 'experience', fromIndex: idx };
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (dragStateRef.current.field === 'experience') {
                            reorderArrayField('experience', dragStateRef.current.fromIndex, idx);
                          }
                          dragStateRef.current = { field: null, fromIndex: null };
                        }}
                        className="rounded-xl border border-border bg-surface-elevated p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary cursor-grab">
                            <GripVertical className="h-3.5 w-3.5 text-muted" />
                            Role #{idx + 1}
                          </span>
                          <div className="flex items-center gap-1">
                            <button type="button" onClick={() => moveItem('experience', idx, -1)} disabled={idx === 0} className="p-1 text-muted hover:text-foreground disabled:opacity-30" title="Move up" aria-label="Move role up"><ChevronUp className="h-4 w-4" /></button>
                            <button type="button" onClick={() => moveItem('experience', idx, 1)} disabled={idx === data.experience.length - 1} className="p-1 text-muted hover:text-foreground disabled:opacity-30" title="Move down" aria-label="Move role down"><ChevronDown className="h-4 w-4" /></button>
                            <button
                              type="button"
                              onClick={() => handleAiImproveExperience(idx, 'rewrite')}
                              disabled={Boolean(aiBusyKey)}
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-surface-hover"
                            >
                              {aiBusyKey === `exp-${idx}-rewrite` ? <Loader2 className="h-3 w-3 animate-spin" /> : <Wand2 className="h-3 w-3" />}
                              AI Rewrite
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAiImproveExperience(idx, 'grammar')}
                              disabled={Boolean(aiBusyKey)}
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-bold text-foreground hover:bg-surface-hover"
                            >
                              {aiBusyKey === `exp-${idx}-grammar` ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3 text-primary" />}
                              Grammar
                            </button>
                            <button
                              type="button"
                              onClick={() => setData((p) => ({ ...p, experience: p.experience.filter((_, i) => i !== idx) }), true)}
                              className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg"
                              title="Remove"
                              aria-label="Remove role"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <div className="grid sm:grid-cols-2 gap-3">
                          <input
                            placeholder="Job Title (e.g. Software Engineer)"
                            value={exp.role}
                            onChange={(e) => {
                              const next = [...data.experience];
                              next[idx] = { ...exp, role: e.target.value };
                              setData((p) => ({ ...p, experience: next }));
                            }}
                            className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          />
                          <input
                            placeholder="Company Name"
                            value={exp.company}
                            onChange={(e) => {
                              const next = [...data.experience];
                              next[idx] = { ...exp, company: e.target.value };
                              setData((p) => ({ ...p, experience: next }));
                            }}
                            className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          />
                          <input
                            placeholder="Location (e.g. Bengaluru / Remote)"
                            value={exp.location || ''}
                            onChange={(e) => {
                              const next = [...data.experience];
                              next[idx] = { ...exp, location: e.target.value };
                              setData((p) => ({ ...p, experience: next }));
                            }}
                            className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          />
                          <input
                            placeholder="Employment Type (e.g. Full-time, Intern)"
                            value={exp.employmentType || ''}
                            onChange={(e) => {
                              const next = [...data.experience];
                              next[idx] = { ...exp, employmentType: e.target.value };
                              setData((p) => ({ ...p, experience: next }));
                            }}
                            className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          />
                          <input
                            placeholder="Start Date (e.g. Jan 2023)"
                            value={exp.startDate}
                            onChange={(e) => {
                              const next = [...data.experience];
                              next[idx] = { ...exp, startDate: e.target.value };
                              setData((p) => ({ ...p, experience: next }));
                            }}
                            className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          />
                          <div className="flex items-center gap-2">
                            <input
                              placeholder="End Date (e.g. Dec 2025)"
                              disabled={exp.current}
                              value={exp.current ? 'Present' : exp.endDate}
                              onChange={(e) => {
                                const next = [...data.experience];
                                next[idx] = { ...exp, endDate: e.target.value };
                                setData((p) => ({ ...p, experience: next }));
                              }}
                              className="flex-1 rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary disabled:opacity-60"
                            />
                            <label className="flex items-center gap-1 text-xs text-muted whitespace-nowrap cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(exp.current)}
                                onChange={(e) => {
                                  const next = [...data.experience];
                                  next[idx] = { ...exp, current: e.target.checked };
                                  setData((p) => ({ ...p, experience: next }), true);
                                }}
                                className="accent-primary"
                              />
                              Current
                            </label>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-muted uppercase mb-1">Role Summary (Optional)</label>
                          <input
                            placeholder="Brief context about scope or team..."
                            value={exp.summary || ''}
                            onChange={(e) => {
                              const next = [...data.experience];
                              next[idx] = { ...exp, summary: e.target.value };
                              setData((p) => ({ ...p, experience: next }));
                            }}
                            className="w-full rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-muted uppercase mb-1">Achievement Bullets (one per line)</label>
                          <textarea
                            rows={4}
                            value={(exp.bullets || []).join('\n')}
                            onChange={(e) => {
                              const next = [...data.experience];
                              next[idx] = { ...exp, bullets: e.target.value.split('\n') };
                              setData((p) => ({ ...p, experience: next }));
                            }}
                            placeholder="Built microservices handling 50k RPM, reducing p95 latency by 35%."
                            className="w-full rounded-xl bg-background border border-border p-3 text-sm text-foreground outline-none focus:border-primary"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeSection === 'education' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-foreground">Education</h2>
                    <p className="text-xs text-muted">Degrees, majors, institutions, dates, and academic honors.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setData((p) => ({ ...p, education: [...p.education, newEducationItem()] }), true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Education
                  </button>
                </div>

                {data.education.length === 0 ? (
                  <p className="text-sm text-muted py-6 text-center border border-dashed border-border rounded-xl">
                    No education entries yet.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {data.education.map((edu, idx) => (
                      <div
                        key={edu.id}
                        draggable
                        onDragStart={() => {
                          dragStateRef.current = { field: 'education', fromIndex: idx };
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (dragStateRef.current.field === 'education') {
                            reorderArrayField('education', dragStateRef.current.fromIndex, idx);
                          }
                          dragStateRef.current = { field: null, fromIndex: null };
                        }}
                        className="rounded-xl border border-border bg-surface-elevated p-4 space-y-3"
                      >
                        <div className="flex justify-between items-center">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary cursor-grab">
                            <GripVertical className="h-3.5 w-3.5 text-muted" />
                            Education #{idx + 1}
                          </span>
                          <div className="flex items-center gap-1">
                            <button type="button" onClick={() => moveItem('education', idx, -1)} disabled={idx === 0} className="p-1 text-muted hover:text-foreground disabled:opacity-30" aria-label="Move education up"><ChevronUp className="h-4 w-4" /></button>
                            <button type="button" onClick={() => moveItem('education', idx, 1)} disabled={idx === data.education.length - 1} className="p-1 text-muted hover:text-foreground disabled:opacity-30" aria-label="Move education down"><ChevronDown className="h-4 w-4" /></button>
                            <button
                              type="button"
                              onClick={() => setData((p) => ({ ...p, education: p.education.filter((_, i) => i !== idx) }), true)}
                              className="p-1 text-rose-500 hover:bg-rose-500/10 rounded-lg"
                              aria-label="Remove education"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                        <div className="grid sm:grid-cols-2 gap-3">
                          <input
                            placeholder="Degree (e.g. B.Tech)"
                            value={edu.degree}
                            onChange={(e) => {
                              const next = [...data.education];
                              next[idx] = { ...edu, degree: e.target.value };
                              setData((p) => ({ ...p, education: next }));
                            }}
                            className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          />
                          <input
                            placeholder="Field of Study (e.g. Computer Science)"
                            value={edu.fieldOfStudy || ''}
                            onChange={(e) => {
                              const next = [...data.education];
                              next[idx] = { ...edu, fieldOfStudy: e.target.value };
                              setData((p) => ({ ...p, education: next }));
                            }}
                            className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          />
                          <input
                            placeholder="Institution / University"
                            value={edu.institution}
                            onChange={(e) => {
                              const next = [...data.education];
                              next[idx] = { ...edu, institution: e.target.value };
                              setData((p) => ({ ...p, education: next }));
                            }}
                            className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          />
                          <input
                            placeholder="Location (e.g. Delhi, India)"
                            value={edu.location || ''}
                            onChange={(e) => {
                              const next = [...data.education];
                              next[idx] = { ...edu, location: e.target.value };
                              setData((p) => ({ ...p, education: next }));
                            }}
                            className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          />
                          <input
                            placeholder="Start Year (e.g. 2020)"
                            value={edu.startDate || ''}
                            onChange={(e) => {
                              const next = [...data.education];
                              next[idx] = { ...edu, startDate: e.target.value };
                              setData((p) => ({ ...p, education: next }));
                            }}
                            className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          />
                          <input
                            placeholder="End Year / Expected (e.g. 2024)"
                            value={edu.endDate}
                            onChange={(e) => {
                              const next = [...data.education];
                              next[idx] = { ...edu, endDate: e.target.value };
                              setData((p) => ({ ...p, education: next }));
                            }}
                            className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          />
                          <input
                            placeholder="Grade Type (CGPA / GPA / %)"
                            value={edu.gradeType || ''}
                            onChange={(e) => {
                              const next = [...data.education];
                              next[idx] = { ...edu, gradeType: e.target.value };
                              setData((p) => ({ ...p, education: next }));
                            }}
                            className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          />
                          <input
                            placeholder="Score (e.g. 8.9 / 10)"
                            value={edu.gradeValue}
                            onChange={(e) => {
                              const next = [...data.education];
                              next[idx] = { ...edu, gradeValue: e.target.value };
                              setData((p) => ({ ...p, education: next }));
                            }}
                            className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          />
                        </div>
                        <input
                          placeholder="Relevant Coursework (optional)"
                          value={edu.coursework || ''}
                          onChange={(e) => {
                            const next = [...data.education];
                            next[idx] = { ...edu, coursework: e.target.value };
                            setData((p) => ({ ...p, education: next }));
                          }}
                          className="w-full rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeSection === 'projects' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-foreground">Projects</h2>
                    <p className="text-xs text-muted">Showcase technical builds, tech stack tags, and measurable outcomes.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setData((p) => ({ ...p, projects: [...p.projects, newProjectItem()] }), true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Project
                  </button>
                </div>

                {data.projects.length === 0 ? (
                  <p className="text-sm text-muted py-6 text-center border border-dashed border-border rounded-xl">
                    No projects yet. Click &ldquo;Add Project&rdquo; to add one.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {data.projects.map((proj, idx) => (
                      <div
                        key={proj.id}
                        draggable
                        onDragStart={() => {
                          dragStateRef.current = { field: 'projects', fromIndex: idx };
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (dragStateRef.current.field === 'projects') {
                            reorderArrayField('projects', dragStateRef.current.fromIndex, idx);
                          }
                          dragStateRef.current = { field: null, fromIndex: null };
                        }}
                        className="rounded-xl border border-border bg-surface-elevated p-4 space-y-3"
                      >
                        <div className="flex justify-between items-center">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary cursor-grab">
                            <GripVertical className="h-3.5 w-3.5 text-muted" />
                            Project #{idx + 1}
                          </span>
                          <div className="flex items-center gap-1">
                            <button type="button" onClick={() => moveItem('projects', idx, -1)} disabled={idx === 0} className="p-1 text-muted hover:text-foreground disabled:opacity-30" aria-label="Move project up"><ChevronUp className="h-4 w-4" /></button>
                            <button type="button" onClick={() => moveItem('projects', idx, 1)} disabled={idx === data.projects.length - 1} className="p-1 text-muted hover:text-foreground disabled:opacity-30" aria-label="Move project down"><ChevronDown className="h-4 w-4" /></button>
                            <button
                              type="button"
                              onClick={() => handleAiImproveProject(idx, 'rewrite')}
                              disabled={Boolean(aiBusyKey)}
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-surface-hover"
                            >
                              {aiBusyKey === `proj-${idx}-rewrite` ? <Loader2 className="h-3 w-3 animate-spin" /> : <Wand2 className="h-3 w-3" />}
                              AI Rewrite
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAiImproveProject(idx, 'grammar')}
                              disabled={Boolean(aiBusyKey)}
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-bold text-foreground hover:bg-surface-hover"
                            >
                              {aiBusyKey === `proj-${idx}-grammar` ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3 text-primary" />}
                              Grammar
                            </button>
                            <button
                              type="button"
                              onClick={() => setData((p) => ({ ...p, projects: p.projects.filter((_, i) => i !== idx) }), true)}
                              className="p-1 text-rose-500 hover:bg-rose-500/10 rounded-lg"
                              aria-label="Remove project"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                        <div className="grid sm:grid-cols-2 gap-3">
                          <input
                            placeholder="Project Name"
                            value={proj.name}
                            onChange={(e) => {
                              const next = [...data.projects];
                              next[idx] = { ...proj, name: e.target.value };
                              setData((p) => ({ ...p, projects: next }));
                            }}
                            className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          />
                          <input
                            placeholder="Your Role (e.g. Lead Developer)"
                            value={proj.role || ''}
                            onChange={(e) => {
                              const next = [...data.projects];
                              next[idx] = { ...proj, role: e.target.value };
                              setData((p) => ({ ...p, projects: next }));
                            }}
                            className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          />
                          <input
                            placeholder="Live URL"
                            value={proj.url}
                            onChange={(e) => {
                              const next = [...data.projects];
                              next[idx] = { ...proj, url: e.target.value };
                              setData((p) => ({ ...p, projects: next }));
                            }}
                            className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          />
                          <input
                            placeholder="Repository URL (GitHub)"
                            value={proj.repoUrl || ''}
                            onChange={(e) => {
                              const next = [...data.projects];
                              next[idx] = { ...proj, repoUrl: e.target.value };
                              setData((p) => ({ ...p, projects: next }));
                            }}
                            className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-muted uppercase mb-1">Tech Stack</label>
                          <TagInput
                            values={proj.techStack || []}
                            onChange={(tags) => {
                              const next = [...data.projects];
                              next[idx] = { ...proj, techStack: tags };
                              setData((p) => ({ ...p, projects: next }), true);
                            }}
                            placeholder="Type technology (React, Node.js...) and press Enter"
                            ariaLabel={`Tech stack for ${proj.name || 'project'}`}
                          />
                        </div>
                        <textarea
                          rows={2}
                          placeholder="Describe problem, solution, and quantifiable impact..."
                          value={proj.description}
                          onChange={(e) => {
                            const next = [...data.projects];
                            next[idx] = { ...proj, description: e.target.value };
                            setData((p) => ({ ...p, projects: next }));
                          }}
                          className="w-full rounded-xl bg-background border border-border p-3 text-sm text-foreground outline-none focus:border-primary"
                        />
                        <textarea
                          rows={2}
                          placeholder="Optional bullet highlights (one per line)..."
                          value={(proj.bullets || []).join('\n')}
                          onChange={(e) => {
                            const next = [...data.projects];
                            next[idx] = { ...proj, bullets: e.target.value.split('\n') };
                            setData((p) => ({ ...p, projects: next }));
                          }}
                          className="w-full rounded-xl bg-background border border-border p-3 text-sm text-foreground outline-none focus:border-primary"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeSection === 'skills' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h2 className="text-lg font-bold text-foreground">Skills</h2>
                    <p className="text-xs text-muted">Press Enter or comma to add skill chips cleanly in each category.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAiSuggestSkills}
                      disabled={Boolean(aiBusyKey)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-primary hover:bg-surface-hover disabled:opacity-50"
                    >
                      {aiBusyKey === 'skills' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                      Suggest Skills
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setData(
                          (p) => ({
                            ...p,
                            skills: [...p.skills, newSkillGroup('Other Skills')],
                          }),
                          true
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-foreground"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Group
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {data.skills.map((group, idx) => (
                    <div key={group.id} className="rounded-xl border border-border bg-surface-elevated p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          value={group.category}
                          aria-label="Skill group category"
                          onChange={(e) => {
                            const next = [...data.skills];
                            next[idx] = { ...group, category: e.target.value };
                            setData((p) => ({ ...p, skills: next }));
                          }}
                          className="font-bold text-sm text-foreground bg-transparent border-b border-border focus:border-primary outline-none flex-1"
                        />
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={() => moveItem('skills', idx, -1)} disabled={idx === 0} className="p-1 text-muted hover:text-foreground disabled:opacity-30" aria-label="Move skill group up"><ChevronUp className="h-4 w-4" /></button>
                          <button type="button" onClick={() => moveItem('skills', idx, 1)} disabled={idx === data.skills.length - 1} className="p-1 text-muted hover:text-foreground disabled:opacity-30" aria-label="Move skill group down"><ChevronDown className="h-4 w-4" /></button>
                          {data.skills.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setData((p) => ({ ...p, skills: p.skills.filter((_, i) => i !== idx) }), true)}
                              className="text-rose-500 p-1"
                              aria-label="Remove skill group"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                      <TagInput
                        values={group.items || []}
                        onChange={(items) => {
                          const next = [...data.skills];
                          next[idx] = syncSkillGroupEntries(group, items);
                          setData((p) => ({ ...p, skills: next }), true);
                        }}
                        placeholder="Add skills (React, TypeScript, Node.js...)"
                        ariaLabel={`Skills for ${group.category}`}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeSection === 'extras' && (
              <div className="space-y-6">
                {/* Certifications */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">Certifications</h3>
                    <button
                      type="button"
                      onClick={() => setData((p) => ({ ...p, certifications: [...p.certifications, newCertificationItem()] }), true)}
                      className="text-xs font-bold text-primary inline-flex items-center gap-1"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                  </div>
                  {data.certifications.map((cert, idx) => (
                    <div key={cert.id} className="rounded-xl border border-border bg-surface-elevated p-3 space-y-2">
                      <div className="grid sm:grid-cols-2 gap-2">
                        <input
                          placeholder="Certification Name"
                          value={cert.name}
                          onChange={(e) => {
                            const next = [...data.certifications];
                            next[idx] = { ...cert, name: e.target.value };
                            setData((p) => ({ ...p, certifications: next }));
                          }}
                          className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground"
                        />
                        <input
                          placeholder="Issuer (e.g. AWS)"
                          value={cert.issuer}
                          onChange={(e) => {
                            const next = [...data.certifications];
                            next[idx] = { ...cert, issuer: e.target.value };
                            setData((p) => ({ ...p, certifications: next }));
                          }}
                          className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground"
                        />
                        <input
                          placeholder="Issue Date (e.g. 2024)"
                          value={cert.issueDate || ''}
                          onChange={(e) => {
                            const next = [...data.certifications];
                            next[idx] = { ...cert, issueDate: e.target.value };
                            setData((p) => ({ ...p, certifications: next }));
                          }}
                          className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground"
                        />
                        <div className="flex items-center gap-2">
                          <input
                            placeholder="Credential URL (optional)"
                            value={cert.credentialUrl || ''}
                            onChange={(e) => {
                              const next = [...data.certifications];
                              next[idx] = { ...cert, credentialUrl: e.target.value };
                              setData((p) => ({ ...p, certifications: next }));
                            }}
                            className="flex-1 rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground"
                          />
                          <button
                            type="button"
                            onClick={() => setData((p) => ({ ...p, certifications: p.certifications.filter((_, i) => i !== idx) }), true)}
                            className="p-2 text-rose-500"
                            aria-label="Remove certification"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Achievements */}
                <div className="space-y-3 pt-2 border-t border-border">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">Achievements &amp; Awards</h3>
                    <button
                      type="button"
                      onClick={() => setData((p) => ({ ...p, achievements: [...p.achievements, newAchievementItem()] }), true)}
                      className="text-xs font-bold text-primary inline-flex items-center gap-1"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                  </div>
                  {data.achievements.map((ach, idx) => (
                    <div key={ach.id} className="rounded-xl border border-border bg-surface-elevated p-3 space-y-2">
                      <div className="grid sm:grid-cols-[1fr_0.7fr_0.5fr_auto] gap-2">
                        <input
                          placeholder="Achievement Title"
                          value={ach.title}
                          onChange={(e) => {
                            const next = [...data.achievements];
                            next[idx] = { ...ach, title: e.target.value };
                            setData((p) => ({ ...p, achievements: next }));
                          }}
                          className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground"
                        />
                        <input
                          placeholder="Organization / Issuer"
                          value={ach.issuer || ''}
                          onChange={(e) => {
                            const next = [...data.achievements];
                            next[idx] = { ...ach, issuer: e.target.value };
                            setData((p) => ({ ...p, achievements: next }));
                          }}
                          className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground"
                        />
                        <input
                          placeholder="Year"
                          value={ach.date || ''}
                          onChange={(e) => {
                            const next = [...data.achievements];
                            next[idx] = { ...ach, date: e.target.value };
                            setData((p) => ({ ...p, achievements: next }));
                          }}
                          className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground"
                        />
                        <button
                          type="button"
                          onClick={() => setData((p) => ({ ...p, achievements: p.achievements.filter((_, i) => i !== idx) }), true)}
                          className="p-2 text-rose-500"
                          aria-label="Remove achievement"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <input
                        placeholder="Details / Outcome"
                        value={ach.description}
                        onChange={(e) => {
                          const next = [...data.achievements];
                          next[idx] = { ...ach, description: e.target.value };
                          setData((p) => ({ ...p, achievements: next }));
                        }}
                        className="w-full rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground"
                      />
                    </div>
                  ))}
                </div>

                {/* Languages */}
                <div className="space-y-3 pt-2 border-t border-border">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">Languages</h3>
                    <button
                      type="button"
                      onClick={() => setData((p) => ({ ...p, languages: [...p.languages, newLanguageItem()] }), true)}
                      className="text-xs font-bold text-primary inline-flex items-center gap-1"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                  </div>
                  <datalist id="language-proficiency-options">
                    <option value="Native" />
                    <option value="Fluent" />
                    <option value="Professional" />
                    <option value="Conversational" />
                    <option value="Basic" />
                  </datalist>
                  {data.languages.map((lang, idx) => (
                    <div key={lang.id} className="grid sm:grid-cols-[1fr_1fr_auto] gap-2">
                      <input
                        placeholder="Language (e.g. English)"
                        value={lang.language}
                        onChange={(e) => {
                          const next = [...data.languages];
                          next[idx] = { ...lang, language: e.target.value };
                          setData((p) => ({ ...p, languages: next }));
                        }}
                        className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground"
                      />
                      <input
                        list="language-proficiency-options"
                        placeholder="Proficiency (e.g. Native / Fluent)"
                        value={lang.proficiency}
                        onChange={(e) => {
                          const next = [...data.languages];
                          next[idx] = { ...lang, proficiency: e.target.value };
                          setData((p) => ({ ...p, languages: next }));
                        }}
                        className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground"
                      />
                      <button
                        type="button"
                        onClick={() => setData((p) => ({ ...p, languages: p.languages.filter((_, i) => i !== idx) }), true)}
                        className="p-2 text-rose-500"
                        aria-label="Remove language"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Custom Sections */}
                <div className="space-y-3 pt-2 border-t border-border">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">Custom Sections</h3>
                    <button
                      type="button"
                      onClick={addCustomSection}
                      className="text-xs font-bold text-primary inline-flex items-center gap-1"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Custom Section
                    </button>
                  </div>
                  {data.customSections.map((sec, sIdx) => (
                    <div key={sec.id} className="rounded-xl border border-border bg-surface-elevated p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <input
                          value={sec.title}
                          aria-label="Custom section title"
                          onChange={(e) => {
                            const next = [...data.customSections];
                            next[sIdx] = { ...sec, title: e.target.value };
                            setData((p) => ({ ...p, customSections: next }));
                          }}
                          className="font-bold text-sm text-foreground bg-transparent border-b border-border focus:border-primary outline-none flex-1"
                        />
                        <select
                          value={sec.layout || 'entries'}
                          aria-label="Custom section layout"
                          onChange={(e) => {
                            const next = [...data.customSections];
                            next[sIdx] = { ...sec, layout: e.target.value };
                            setData((p) => ({ ...p, customSections: next }), true);
                          }}
                          className="rounded-lg bg-background border border-border px-2.5 py-1 text-xs font-semibold text-foreground"
                        >
                          <option value="entries">Entries</option>
                          <option value="list">Bullets</option>
                          <option value="tags">Tags</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...data.customSections];
                            next[sIdx] = {
                              ...sec,
                              items: [...(sec.items || []), { id: makeId(), title: '', subtitle: '', date: '', description: '', bullets: [] }],
                            };
                            setData((p) => ({ ...p, customSections: next }), true);
                          }}
                          className="text-xs font-bold text-primary inline-flex items-center gap-1"
                        >
                          <Plus className="h-3 w-3" /> Item
                        </button>
                        <button
                          type="button"
                          onClick={() => removeCustomSection(sec.id)}
                          className="text-rose-500 p-1"
                          aria-label="Remove custom section"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      {(sec.items || []).map((item, iIdx) => (
                        <div key={item.id} className="rounded-lg border border-border bg-card p-3 space-y-2">
                          <div className="grid sm:grid-cols-[1fr_1fr_0.6fr_auto] gap-2">
                            <input
                              placeholder="Title / Label"
                              value={item.title}
                              onChange={(e) => {
                                const next = [...data.customSections];
                                const items = [...sec.items];
                                items[iIdx] = { ...item, title: e.target.value };
                                next[sIdx] = { ...sec, items };
                                setData((p) => ({ ...p, customSections: next }));
                              }}
                              className="rounded-xl bg-background border border-border px-3 py-1.5 text-sm text-foreground"
                            />
                            <input
                              placeholder="Subtitle / Org"
                              value={item.subtitle || ''}
                              onChange={(e) => {
                                const next = [...data.customSections];
                                const items = [...sec.items];
                                items[iIdx] = { ...item, subtitle: e.target.value };
                                next[sIdx] = { ...sec, items };
                                setData((p) => ({ ...p, customSections: next }));
                              }}
                              className="rounded-xl bg-background border border-border px-3 py-1.5 text-sm text-foreground"
                            />
                            <input
                              placeholder="Date"
                              value={item.date || ''}
                              onChange={(e) => {
                                const next = [...data.customSections];
                                const items = [...sec.items];
                                items[iIdx] = { ...item, date: e.target.value };
                                next[sIdx] = { ...sec, items };
                                setData((p) => ({ ...p, customSections: next }));
                              }}
                              className="rounded-xl bg-background border border-border px-3 py-1.5 text-sm text-foreground"
                            />
                            {sec.items.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const next = [...data.customSections];
                                  next[sIdx] = { ...sec, items: sec.items.filter((_, i) => i !== iIdx) };
                                  setData((p) => ({ ...p, customSections: next }), true);
                                }}
                                className="p-1.5 text-rose-500"
                                aria-label="Remove item"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                          <input
                            placeholder="Description"
                            value={item.description}
                            onChange={(e) => {
                              const next = [...data.customSections];
                              const items = [...sec.items];
                              items[iIdx] = { ...item, description: e.target.value };
                              next[sIdx] = { ...sec, items };
                              setData((p) => ({ ...p, customSections: next }));
                            }}
                            className="w-full rounded-xl bg-background border border-border px-3 py-1.5 text-sm text-foreground"
                          />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeSection === 'order' && (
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
                  setData((p) => {
                    const current = p.meta?.hiddenSections || [];
                    const exists = current.includes(key);
                    return {
                      ...p,
                      meta: {
                        ...p.meta,
                        hiddenSections: exists ? current.filter((k) => k !== key) : [...current, key],
                      },
                    };
                  }, true)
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
            )}

            {activeSection === 'design' && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-foreground">Templates &amp; Page Layout</h2>
                  <p className="text-xs text-muted">Switch templates, page size, typography, and spacing without losing resume data.</p>
                </div>

                <TemplateSelector
                  template={templateId}
                  setTemplate={setTemplateId}
                  savedTemplateId={savedTemplateId}
                />

                <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-border">
                  <div>
                    <label className="block text-[11px] font-semibold text-muted uppercase mb-1.5">Page Size</label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'A4', label: 'A4 (210×297mm)' },
                        { id: 'LETTER', label: 'Letter (8.5×11in)' },
                      ].map((sz) => (
                        <button
                          key={sz.id}
                          type="button"
                          onClick={() => updateDesign({ pageSize: sz.id }, true)}
                          className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                            pageSize === sz.id
                              ? 'border-primary bg-primary/15 text-primary'
                              : 'border-border bg-background text-muted hover:text-foreground'
                          }`}
                        >
                          {sz.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-muted uppercase mb-1.5">Spacing Density</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {['compact', 'normal', 'spacious'].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => updateDesign({ density: d }, true)}
                          className={`rounded-xl border px-2.5 py-2 text-xs font-bold capitalize transition ${
                            (data.meta?.design?.density || 'normal') === d
                              ? 'border-primary bg-primary/15 text-primary'
                              : 'border-border bg-background text-muted hover:text-foreground'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-muted uppercase mb-1.5">Font Family</label>
                    <select
                      value={data.meta?.design?.fontFamily || 'inter'}
                      onChange={(e) => updateDesign({ fontFamily: e.target.value }, true)}
                      className="w-full rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground"
                    >
                      <option value="inter">Inter (Clean Sans)</option>
                      <option value="jakarta">Plus Jakarta Sans</option>
                      <option value="serif">Georgia (Executive Serif)</option>
                      <option value="mono">JetBrains Mono (Technical)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-muted uppercase mb-1.5">Accent Color</label>
                    <div className="flex items-center gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {ACCENT_SWATCHES.map((swatch) => (
                          <button
                            key={swatch}
                            type="button"
                            onClick={() => updateDesign({ accentColor: swatch }, true)}
                            aria-label={`Select color ${swatch}`}
                            className={`h-6 w-6 rounded-full border-2 transition ${
                              data.meta?.design?.accentColor === swatch ? 'border-foreground scale-110' : 'border-transparent'
                            }`}
                            style={{ backgroundColor: swatch }}
                          />
                        ))}
                      </div>
                      <input
                        type="color"
                        aria-label="Custom accent color"
                        value={data.meta?.design?.accentColor || '#c5a059'}
                        onChange={(e) => updateDesign({ accentColor: e.target.value })}
                        className="h-8 w-10 rounded-lg bg-background border border-border p-0.5 cursor-pointer shrink-0"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-muted uppercase mb-1.5">
                      Base Font Size ({data.meta?.design?.fontSizePt || 10.5} pt)
                    </label>
                    <input
                      type="range"
                      min="8.5"
                      max="13"
                      step="0.5"
                      value={data.meta?.design?.fontSizePt || 10.5}
                      onChange={(e) => updateDesign({ fontSizePt: Number(e.target.value) })}
                      className="w-full accent-primary"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-muted uppercase mb-1.5">
                      Line Height ({data.meta?.design?.lineHeight || 1.45})
                    </label>
                    <input
                      type="range"
                      min="1.2"
                      max="1.8"
                      step="0.05"
                      value={data.meta?.design?.lineHeight || 1.45}
                      onChange={(e) => updateDesign({ lineHeight: Number(e.target.value) })}
                      className="w-full accent-primary"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'ats' && (
              <ATSAnalysisPanel
                data={data}
                ats={ats}
                user={user}
                token={token}
                aiQuota={aiQuota}
                onUpdateTargetMeta={(patch) =>
                  setData((p) => ({ ...p, meta: { ...p.meta, ...patch } }))
                }
                onQuotaUpdate={updateQuotaFromResponse}
                onRequireAuth={requireAiAuth}
              />
            )}

            {activeSection === 'tailor' && (
              <JobTailoringPanel
                data={data}
                user={user}
                token={token}
                aiQuota={aiQuota}
                onUpdateTargetMeta={(patch) =>
                  setData((p) => ({ ...p, meta: { ...p.meta, ...patch } }))
                }
                onApplyTailoredResume={(updatedResume, count) => {
                  setData(updatedResume, true);
                  addToast('success', 'Tailoring Applied', `Applied ${count} approved change(s) to your resume.`);
                }}
                onQuotaUpdate={updateQuotaFromResponse}
                onRequireAuth={requireAiAuth}
              />
            )}

            {activeSection === 'coverLetter' && (
              <CoverLetterPanel
                data={data}
                resumeId={resumeId}
                user={user}
                token={token}
                aiQuota={aiQuota}
                onQuotaUpdate={updateQuotaFromResponse}
                onRequireAuth={requireAiAuth}
                addToast={addToast}
              />
            )}
          </div>
        </div>

        {/* RIGHT PANE: Responsive Live Multi-Page Preview */}
        <div
          ref={previewContainerRef}
          className={`${mobilePane === 'editor' ? 'hidden lg:block' : 'block'} lg:sticky lg:top-24`}
        >
          <div className="print-hide mb-2 flex items-center justify-between text-xs text-muted px-1 gap-2 flex-wrap">
            <span className="font-bold uppercase tracking-wider">
              Live {pageDims.shortLabel} Preview ({templateId}) • {pageCount} page{pageCount === 1 ? '' : 's'}
            </span>
            <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-card p-0.5 text-[11px] font-semibold">
              {[
                { id: 'fit', label: `Fit (${Math.round(previewScale * 100)}%)` },
                { id: '0.75', label: '75%' },
                { id: '1', label: '100%' },
              ].map((z) => (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => setZoomMode(z.id)}
                  className={`rounded-md px-2 py-0.5 transition ${
                    zoomMode === z.id ? 'bg-primary text-primary-foreground' : 'text-muted hover:text-foreground'
                  }`}
                >
                  {z.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface-elevated p-3 overflow-auto flex justify-center max-h-[82vh]">
            <div
              style={{
                width: `${pageDims.widthMm * MM_TO_PX * previewScale}px`,
                minHeight: `${pageCount * pageDims.heightMm * MM_TO_PX * previewScale}px`,
              }}
            >
              <div
                style={{
                  transform: `scale(${previewScale})`,
                  transformOrigin: 'top left',
                  width: `${pageDims.widthMm}mm`,
                }}
              >
                <ResumePrintable
                  data={data}
                  templateId={templateId}
                  onPageCountChange={setPageCount}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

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

      <ShareResumeModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        resumeId={resumeId}
        token={token}
        isPublic={shareMeta.isPublic}
        shareSlug={shareMeta.shareSlug}
        onShareUpdated={(next) => setShareMeta(next)}
      />

      <ImportResumeModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={handleImportedPayload}
        token={token}
      />

      <ImportCareerProfileModal
        open={careerProfileOpen}
        onClose={() => setCareerProfileOpen(false)}
        token={token}
        onApply={(profile, opts) => {
          setData((prev) => applyCareerProfileToResume(prev, profile, { ...opts, user }), true);
          addToast('success', 'Applied Career Profile', 'Selected Career Profile entries added to this resume snapshot.');
        }}
      />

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
    </div>
  );
}
