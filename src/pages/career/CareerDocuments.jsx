import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Folder,
  FolderPlus,
  FileText,
  Mail,
  FileUp,
  Search,
  Star,
  Tag,
  Copy,
  Trash2,
  Pencil,
  FolderInput,
  History,
  Download,
  Eye,
  ExternalLink,
  RefreshCw,
  ChevronRight,
  X,
  Loader2,
  AlertCircle,
  Plus,
  RotateCcw,
} from 'lucide-react';
import CareerWorkspaceNav from '../../components/career/CareerWorkspaceNav.jsx';
import TagInput from '../../components/resume/TagInput.jsx';
import VersionHistoryModal from '../../components/resume/VersionHistoryModal.jsx';
import ImportResumeModal from '../../components/resume/ImportResumeModal.jsx';
import DocumentPreviewModal from '../../components/career/DocumentPreviewModal.jsx';
import {
  apiGetDocumentsOverview,
  apiCreateFolder,
  apiUpdateFolder,
  apiDeleteFolder,
  apiOrganizeResume,
  apiOrganizeCoverLetter,
  apiDuplicateCoverLetter,
  apiListCoverLetterVersions,
  apiCreateCoverLetterVersion,
  apiRestoreCoverLetterVersion,
  apiUploadCareerDocument,
  apiUpdateCareerDocument,
  apiDuplicateCareerDocument,
  apiDeleteCareerDocument,
  apiListCareerDocumentVersions,
  apiUploadCareerDocumentVersion,
  apiRestoreCareerDocumentVersion,
  apiDownloadProtectedFile,
} from '../../lib/apiCareer.js';
import {
  apiDuplicateResume,
  apiDeleteResume,
  apiUpdateResume,
} from '../../lib/apiResume.js';
import { apiDeleteCoverLetter } from '../../lib/api.js';
import {
  DOC_TYPE_LABELS,
  buildFolderBreadcrumbs,
  filterAndSortUnifiedDocuments,
  isPreviewableDocument,
} from '../../lib/career/careerHelpers.js';
import { useAuth } from '../../lib/authStore.js';
import { useToasts } from '../../lib/toastStore.js';
import { useSeo } from '../../lib/seo.js';

export default function CareerDocuments() {
  useSeo({
    title: 'Document Management | Resume PRO',
    description: 'Organize resumes, cover letters, and uploaded career documents in folders with tags, favorites, and versions.',
  });

  const navigate = useNavigate();
  const { user, token } = useAuth();
  const { addToast } = useToasts();

  const [overview, setOverview] = useState({
    folders: [],
    resumes: [],
    coverLetters: [],
    documents: [],
    migrationRequired: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  // Filters & Navigation
  const [activeFolderId, setActiveFolderId] = useState(null);
  const [includeSubfolders, setIncludeSubfolders] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [tagFilter, setTagFilter] = useState('');
  const [sortBy, setSortBy] = useState('updated');

  // Modals
  const [folderModal, setFolderModal] = useState(null); // { mode: 'create'|'rename', parentId, folder }
  const [folderName, setFolderName] = useState('');
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadForm, setUploadForm] = useState({ file: null, title: '', docType: 'certificate', tags: [], notes: '' });
  const [uploading, setUploading] = useState(false);
  const [importResumeOpen, setImportResumeOpen] = useState(false);

  const [renameItem, setRenameItem] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [moveItem, setMoveItem] = useState(null);
  const [moveTargetFolderId, setMoveTargetFolderId] = useState('');
  const [tagItem, setTagItem] = useState(null);
  const [tagValues, setTagValues] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(null); // { kind: 'folder'|'item', target }
  const [previewTarget, setPreviewTarget] = useState(null);

  // Versions
  const [resumeVersionTarget, setResumeVersionTarget] = useState(null);
  const [docVersionTarget, setDocVersionTarget] = useState(null); // unified cover_letter | career_document
  const [docVersions, setDocVersions] = useState([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [versionLabel, setVersionLabel] = useState('');
  const [versionFile, setVersionFile] = useState(null);
  const [versionSaving, setVersionSaving] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!token) {
      navigate('/auth');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await apiGetDocumentsOverview();
      setOverview({
        folders: res.folders || [],
        resumes: res.resumes || [],
        coverLetters: res.coverLetters || [],
        documents: res.documents || [],
        migrationRequired: Boolean(res.migrationRequired),
      });
    } catch (err) {
      if (err?.status === 401) navigate('/auth');
      else setError(err?.message || 'Failed to load documents.');
    } finally {
      setLoading(false);
    }
  }, [token, navigate]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const unifiedItems = useMemo(() => {
    const resItems = (overview.resumes || []).map((r) => ({
      id: r.id,
      kind: 'resume',
      kindLabel: 'Resume',
      title: r.title || 'Untitled Resume',
      subtitle: `${r.templateId || 'ats'} • ${r.atsScore || 0}% ATS${r.isMaster ? ' • Master' : ''}`,
      folderId: r.folderId || null,
      tags: r.tags || [],
      isFavorite: Boolean(r.isFavorite),
      updatedAt: r.updatedAt || r.createdAt,
      createdAt: r.createdAt,
      raw: r,
    }));
    const clItems = (overview.coverLetters || []).map((cl) => ({
      id: cl.id,
      kind: 'cover_letter',
      kindLabel: 'Cover Letter',
      title: cl.title || 'Cover Letter',
      subtitle: [cl.targetRole, cl.companyName].filter(Boolean).join(' • ') || 'Cover letter draft',
      folderId: cl.folderId || null,
      tags: cl.tags || [],
      isFavorite: Boolean(cl.isFavorite),
      updatedAt: cl.updatedAt || cl.createdAt,
      createdAt: cl.createdAt,
      raw: cl,
    }));
    const docItems = (overview.documents || []).map((d) => ({
      id: d.id,
      kind: 'career_document',
      kindLabel: DOC_TYPE_LABELS[d.docType] || 'Document',
      title: d.title || d.fileName,
      subtitle: `${d.fileName} • ${Math.max(1, Math.round((d.sizeBytes || 0) / 1024))} KB • v${d.versionNumber || 1}`,
      fileName: d.fileName,
      folderId: d.folderId || null,
      tags: d.tags || [],
      isFavorite: Boolean(d.isFavorite),
      updatedAt: d.updatedAt || d.createdAt,
      createdAt: d.createdAt,
      raw: d,
    }));
    return [...resItems, ...clItems, ...docItems];
  }, [overview]);

  const allTags = useMemo(() => {
    const set = new Set();
    for (const item of unifiedItems) {
      for (const t of item.tags || []) set.add(t);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [unifiedItems]);

  const breadcrumbs = useMemo(
    () => buildFolderBreadcrumbs(overview.folders, activeFolderId),
    [overview.folders, activeFolderId]
  );

  const visibleChildFolders = useMemo(
    () => (overview.folders || []).filter((f) => (f.parentId || null) === (activeFolderId || null)),
    [overview.folders, activeFolderId]
  );

  const filteredItems = useMemo(
    () =>
      filterAndSortUnifiedDocuments(unifiedItems, {
        search,
        typeFilter,
        folderId: activeFolderId,
        includeSubfolders,
        folders: overview.folders,
        favoritesOnly,
        tagFilter,
        sortBy,
      }),
    [unifiedItems, search, typeFilter, activeFolderId, includeSubfolders, overview.folders, favoritesOnly, tagFilter, sortBy]
  );

  // Folder Actions
  const handleSaveFolder = async (e) => {
    e.preventDefault();
    const trimmed = folderName.trim();
    if (!trimmed) return;
    try {
      if (folderModal.mode === 'create') {
        await apiCreateFolder({ name: trimmed, parentId: folderModal.parentId || null });
        addToast('success', 'Folder Created', `Created "${trimmed}".`);
      } else {
        await apiUpdateFolder(folderModal.folder.id, { name: trimmed });
        addToast('success', 'Folder Renamed', `Renamed to "${trimmed}".`);
      }
      setFolderModal(null);
      setFolderName('');
      await loadOverview();
    } catch (err) {
      addToast('error', 'Folder Error', err?.message || 'Unable to save folder.');
    }
  };

  // Upload Career Document
  const handleUploadDoc = async (e) => {
    e.preventDefault();
    if (!uploadForm.file) {
      addToast('error', 'File Required', 'Select a PDF, DOCX, TXT, MD, or image file.');
      return;
    }
    setUploading(true);
    try {
      await apiUploadCareerDocument({
        file: uploadForm.file,
        title: uploadForm.title.trim() || uploadForm.file.name.replace(/\.[^.]+$/, ''),
        docType: uploadForm.docType,
        folderId: activeFolderId,
        tags: uploadForm.tags,
        notes: uploadForm.notes,
      });
      addToast('success', 'Document Uploaded', 'Saved securely in your private document vault.');
      setUploadModalOpen(false);
      setUploadForm({ file: null, title: '', docType: 'certificate', tags: [], notes: '' });
      await loadOverview();
    } catch (err) {
      addToast('error', 'Upload Failed', err?.message || 'Could not upload document.');
    } finally {
      setUploading(false);
    }
  };

  // Item Actions
  const handleToggleFavorite = async (item) => {
    setBusyId(item.id);
    const nextFav = !item.isFavorite;
    try {
      if (item.kind === 'resume') await apiOrganizeResume(item.id, { isFavorite: nextFav });
      else if (item.kind === 'cover_letter') await apiOrganizeCoverLetter(item.id, { isFavorite: nextFav });
      else await apiUpdateCareerDocument(item.id, { isFavorite: nextFav });
      await loadOverview();
    } catch (err) {
      addToast('error', 'Update Failed', err?.message || 'Could not update favorite status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRenameSubmit = async (e) => {
    e.preventDefault();
    if (!renameItem || !renameValue.trim()) return;
    setBusyId(renameItem.id);
    try {
      const nextTitle = renameValue.trim();
      if (renameItem.kind === 'resume') await apiUpdateResume({ token, id: renameItem.id, title: nextTitle });
      else if (renameItem.kind === 'cover_letter') await apiOrganizeCoverLetter(renameItem.id, { title: nextTitle });
      else await apiUpdateCareerDocument(renameItem.id, { title: nextTitle });
      setRenameItem(null);
      addToast('success', 'Renamed', `Updated title to "${nextTitle}".`);
      await loadOverview();
    } catch (err) {
      addToast('error', 'Rename Failed', err?.message || 'Unable to rename document.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMoveSubmit = async (e) => {
    e.preventDefault();
    if (!moveItem) return;
    setBusyId(moveItem.id);
    const folderId = moveTargetFolderId || null;
    try {
      if (moveItem.kind === 'resume') await apiOrganizeResume(moveItem.id, { folderId });
      else if (moveItem.kind === 'cover_letter') await apiOrganizeCoverLetter(moveItem.id, { folderId });
      else await apiUpdateCareerDocument(moveItem.id, { folderId });
      setMoveItem(null);
      addToast('success', 'Moved', 'Updated document folder.');
      await loadOverview();
    } catch (err) {
      addToast('error', 'Move Failed', err?.message || 'Unable to move document.');
    } finally {
      setBusyId(null);
    }
  };

  const handleTagsSubmit = async (e) => {
    e.preventDefault();
    if (!tagItem) return;
    setBusyId(tagItem.id);
    try {
      if (tagItem.kind === 'resume') await apiOrganizeResume(tagItem.id, { tags: tagValues });
      else if (tagItem.kind === 'cover_letter') await apiOrganizeCoverLetter(tagItem.id, { tags: tagValues });
      else await apiUpdateCareerDocument(tagItem.id, { tags: tagValues });
      setTagItem(null);
      addToast('success', 'Tags Saved', 'Updated document tags.');
      await loadOverview();
    } catch (err) {
      addToast('error', 'Tags Error', err?.message || 'Unable to update tags.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDuplicate = async (item) => {
    setBusyId(item.id);
    try {
      if (item.kind === 'resume') await apiDuplicateResume({ token, id: item.id });
      else if (item.kind === 'cover_letter') await apiDuplicateCoverLetter(item.id);
      else await apiDuplicateCareerDocument(item.id);
      addToast('success', 'Duplicated', `Created a copy of "${item.title}".`);
      await loadOverview();
    } catch (err) {
      addToast('error', 'Duplicate Failed', err?.message || 'Unable to duplicate document.');
    } finally {
      setBusyId(null);
    }
  };

  const executeDelete = async () => {
    if (!confirmDelete) return;
    const { kind, target } = confirmDelete;
    setBusyId(target.id);
    try {
      if (kind === 'folder') {
        await apiDeleteFolder(target.id);
        if (activeFolderId === target.id) setActiveFolderId(target.parentId || null);
        addToast('success', 'Folder Deleted', 'Folder removed; documents inside were kept safe.');
      } else if (target.kind === 'resume') {
        await apiDeleteResume({ token, id: target.id });
        addToast('success', 'Resume Deleted', 'Removed resume from vault.');
      } else if (target.kind === 'cover_letter') {
        await apiDeleteCoverLetter(target.id);
        addToast('success', 'Cover Letter Deleted', 'Removed cover letter.');
      } else {
        await apiDeleteCareerDocument(target.id);
        addToast('success', 'Document Deleted', 'Removed uploaded document.');
      }
      setConfirmDelete(null);
      await loadOverview();
    } catch (err) {
      addToast('error', 'Delete Failed', err?.message || 'Could not delete.');
    } finally {
      setBusyId(null);
    }
  };

  const openVersions = async (item) => {
    if (item.kind === 'resume') {
      setResumeVersionTarget(item.raw);
      return;
    }
    setDocVersionTarget(item);
    setVersionsLoading(true);
    setDocVersions([]);
    try {
      const res =
        item.kind === 'cover_letter'
          ? await apiListCoverLetterVersions(item.id)
          : await apiListCareerDocumentVersions(item.id);
      setDocVersions(res?.versions || []);
    } catch (err) {
      addToast('error', 'Versions Unavailable', err?.message || 'Unable to load versions.');
    } finally {
      setVersionsLoading(false);
    }
  };

  const handleSaveDocVersion = async (e) => {
    e.preventDefault();
    if (!docVersionTarget) return;
    setVersionSaving(true);
    try {
      if (docVersionTarget.kind === 'cover_letter') {
        await apiCreateCoverLetterVersion(docVersionTarget.id, versionLabel);
        const res = await apiListCoverLetterVersions(docVersionTarget.id);
        setDocVersions(res?.versions || []);
      } else {
        if (!versionFile) {
          addToast('error', 'File Required', 'Attach a new file version to upload.');
          setVersionSaving(false);
          return;
        }
        await apiUploadCareerDocumentVersion(docVersionTarget.id, { file: versionFile, label: versionLabel });
        const res = await apiListCareerDocumentVersions(docVersionTarget.id);
        setDocVersions(res?.versions || []);
        setVersionFile(null);
        await loadOverview();
      }
      setVersionLabel('');
      addToast('success', 'Version Saved', 'Recorded new version.');
    } catch (err) {
      addToast('error', 'Version Failed', err?.message || 'Could not save version.');
    } finally {
      setVersionSaving(false);
    }
  };

  const handleRestoreDocVersion = async (versionId) => {
    if (!docVersionTarget) return;
    setVersionSaving(true);
    try {
      if (docVersionTarget.kind === 'cover_letter') {
        await apiRestoreCoverLetterVersion(docVersionTarget.id, versionId);
      } else {
        await apiRestoreCareerDocumentVersion(docVersionTarget.id, versionId);
      }
      addToast('success', 'Version Restored', 'Active document updated to selected version.');
      setDocVersionTarget(null);
      await loadOverview();
    } catch (err) {
      addToast('error', 'Restore Failed', err?.message || 'Could not restore version.');
    } finally {
      setVersionSaving(false);
    }
  };

  const handleDownloadDoc = async (item) => {
    try {
      await apiDownloadProtectedFile(`/career/documents/${item.id}/download`, item.fileName || 'document');
    } catch (err) {
      addToast('error', 'Download Failed', err?.message || 'Unable to download file.');
    }
  };

  const handlePreviewDoc = (item) => {
    setPreviewTarget({
      title: item.title,
      fileName: item.fileName || item.raw?.fileName || 'document',
      mimeType: item.raw?.mimeType || '',
      previewPath: `/career/documents/${item.id}/preview`,
      downloadPath: `/career/documents/${item.id}/download`,
    });
  };

  const handlePreviewDocVersion = (docItem, version) => {
    setPreviewTarget({
      title: `${docItem.title || 'Document'} (v${version.versionNumber})`,
      fileName: version.snapshot?.fileName || docItem.fileName || 'document',
      mimeType: version.snapshot?.mimeType || docItem.raw?.mimeType || '',
      previewPath: `/career/documents/${docItem.id}/versions/${version.id}/preview`,
      downloadPath: `/career/documents/${docItem.id}/versions/${version.id}/download`,
    });
  };

  const handleDownloadPreviewTarget = async (target) => {
    if (!target?.downloadPath) return;
    try {
      await apiDownloadProtectedFile(target.downloadPath, target.fileName || 'document');
    } catch (err) {
      addToast('error', 'Download Failed', err?.message || 'Unable to download file.');
    }
  };

  const handleDownloadDocVersion = async (docItem, version) => {
    try {
      await apiDownloadProtectedFile(
        `/career/documents/${docItem.id}/versions/${version.id}/download`,
        version.snapshot?.fileName || docItem.fileName || 'document'
      );
    } catch (err) {
      addToast('error', 'Download Failed', err?.message || 'Unable to download file version.');
    }
  };

  return (
    <div className="w-full min-h-[75vh] py-4 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <CareerWorkspaceNav migrationRequired={overview.migrationRequired} />

        {/* Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setActiveFolderId(null)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-bold border transition ${
                activeFolderId === null
                  ? 'border-primary bg-primary/15 text-primary'
                  : 'border-border bg-card text-foreground hover:bg-surface-hover'
              }`}
            >
              <Folder className="h-3.5 w-3.5" />
              All Documents
            </button>
            {breadcrumbs.map((crumb) => (
              <div key={crumb.id} className="inline-flex items-center gap-1">
                <ChevronRight className="h-3.5 w-3.5 text-muted" />
                <button
                  type="button"
                  onClick={() => setActiveFolderId(crumb.id)}
                  className={`rounded-xl px-3 py-2 font-bold border transition ${
                    activeFolderId === crumb.id
                      ? 'border-primary bg-primary/15 text-primary'
                      : 'border-border bg-card text-foreground hover:bg-surface-hover'
                  }`}
                >
                  {crumb.name}
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setFolderName('');
                setFolderModal({ mode: 'create', parentId: activeFolderId });
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-bold text-foreground hover:bg-surface-hover"
            >
              <FolderPlus className="h-3.5 w-3.5 text-primary" />
              {activeFolderId ? 'New Subfolder' : 'New Folder'}
            </button>
            <button
              type="button"
              onClick={() => setUploadModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-bold text-foreground hover:bg-surface-hover"
            >
              <FileUp className="h-3.5 w-3.5 text-primary" />
              Upload Document
            </button>
            <button
              type="button"
              onClick={() => setImportResumeOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-bold text-foreground hover:bg-surface-hover"
            >
              <FileText className="h-3.5 w-3.5 text-primary" />
              Import Resume
            </button>
            <button
              type="button"
              onClick={() => navigate('/builder', { state: { fresh: true } })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110"
            >
              <Plus className="h-3.5 w-3.5" />
              New Resume
            </button>
          </div>
        </div>

        {/* Search, Filter & Sort Controls */}
        <div className="rounded-2xl border border-border bg-card p-4 mb-6 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search documents"
                placeholder="Search resumes, cover letters, uploaded files, or tags..."
                className="w-full rounded-xl border border-border bg-background pl-10 pr-4 py-2 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-border bg-surface-elevated p-1 text-xs font-bold">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'resume', label: 'Resumes' },
                  { id: 'cover_letter', label: 'Cover Letters' },
                  { id: 'career_document', label: 'Uploads' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTypeFilter(tab.id)}
                    className={`rounded-lg px-2.5 py-1.5 transition ${
                      typeFilter === tab.id ? 'bg-primary text-primary-foreground' : 'text-muted hover:text-foreground'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setFavoritesOnly((v) => !v)}
                aria-pressed={favoritesOnly}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  favoritesOnly
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-400'
                    : 'border-border bg-surface-elevated text-muted hover:text-foreground'
                }`}
              >
                <Star className={`h-3.5 w-3.5 ${favoritesOnly ? 'fill-amber-400' : ''}`} />
                Favorites
              </button>

              {allTags.length > 0 && (
                <select
                  aria-label="Filter by tag"
                  value={tagFilter}
                  onChange={(e) => setTagFilter(e.target.value)}
                  className="rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-bold text-foreground"
                >
                  <option value="">All Tags</option>
                  {allTags.map((t) => (
                    <option key={t} value={t}>
                      #{t}
                    </option>
                  ))}
                </select>
              )}

              <select
                aria-label="Sort documents"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-bold text-foreground"
              >
                <option value="updated">Recently Updated</option>
                <option value="title">Name (A–Z)</option>
                <option value="type">Document Type</option>
                <option value="favorites">Favorites First</option>
              </select>
            </div>
          </div>

          {activeFolderId && (
            <label className="inline-flex items-center gap-2 text-xs text-muted cursor-pointer">
              <input
                type="checkbox"
                checked={includeSubfolders}
                onChange={(e) => setIncludeSubfolders(e.target.checked)}
              />
              Include files inside nested subfolders
            </label>
          )}
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-44 rounded-3xl border border-border bg-card" />
            ))}
          </div>
        ) : error ? (
          <div role="alert" className="rounded-3xl border border-error/30 bg-error/10 p-8 text-center space-y-3">
            <AlertCircle className="h-8 w-8 text-error mx-auto" />
            <p className="text-sm font-medium text-error">{error}</p>
            <button
              type="button"
              onClick={loadOverview}
              className="inline-flex items-center gap-1.5 rounded-xl border border-error/30 bg-card px-4 py-2 text-xs font-bold text-foreground hover:bg-surface-hover"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Subfolders inside current location */}
            {visibleChildFolders.length > 0 && (
              <section aria-label="Folders">
                <h2 className="text-xs font-black uppercase tracking-wider text-muted mb-3">
                  Folders ({visibleChildFolders.length})
                </h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {visibleChildFolders.map((folder) => (
                    <div
                      key={folder.id}
                      className="rounded-2xl border border-border bg-card p-3.5 flex items-center justify-between gap-2 hover:border-primary/40 transition"
                    >
                      <button
                        type="button"
                        onClick={() => setActiveFolderId(folder.id)}
                        className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                      >
                        <Folder className="h-5 w-5 text-primary shrink-0" />
                        <span className="text-sm font-bold text-foreground truncate">{folder.name}</span>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setFolderName(folder.name);
                            setFolderModal({ mode: 'rename', folder });
                          }}
                          aria-label={`Rename folder ${folder.name}`}
                          className="p-1.5 text-muted hover:text-foreground rounded-lg"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete({ kind: 'folder', target: folder })}
                          aria-label={`Delete folder ${folder.name}`}
                          className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded-lg"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Files */}
            {filteredItems.length === 0 ? (
              <div className="rounded-3xl border border-border bg-card p-10 text-center space-y-3">
                <Folder className="h-12 w-12 text-muted mx-auto" />
                <h3 className="text-lg font-bold text-foreground">No documents in this view</h3>
                <p className="text-xs text-muted max-w-md mx-auto">
                  Create a resume, generate a cover letter, upload a supporting file, or clear your active filters.
                </p>
                {(search || typeFilter !== 'all' || favoritesOnly || tagFilter) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setTypeFilter('all');
                      setFavoritesOnly(false);
                      setTagFilter('');
                    }}
                    className="rounded-xl border border-border bg-surface-elevated px-4 py-2 text-xs font-bold text-foreground"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredItems.map((item) => {
                  const Icon =
                    item.kind === 'resume' ? FileText : item.kind === 'cover_letter' ? Mail : FileUp;
                  const folderObj = (overview.folders || []).find((f) => f.id === item.folderId);
                  return (
                    <article
                      key={`${item.kind}-${item.id}`}
                      className="rounded-3xl border border-border bg-card p-5 shadow-card flex flex-col justify-between gap-4 hover:border-primary/40 transition"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-elevated px-2.5 py-0.5 text-[10px] font-bold uppercase text-primary">
                              <Icon className="h-3 w-3" />
                              {item.kindLabel}
                            </span>
                            {folderObj && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-0.5 text-[10px] font-semibold text-muted">
                                <Folder className="h-2.5 w-2.5" />
                                {folderObj.name}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => handleToggleFavorite(item)}
                            aria-label={item.isFavorite ? `Remove ${item.title} from favorites` : `Favorite ${item.title}`}
                            className={`p-1.5 rounded-full transition ${
                              item.isFavorite ? 'text-amber-400 bg-amber-500/15' : 'text-muted hover:text-foreground'
                            }`}
                          >
                            <Star className={`h-4 w-4 ${item.isFavorite ? 'fill-amber-400' : ''}`} />
                          </button>
                        </div>

                        <div>
                          <h3 className="text-base font-black text-foreground truncate">{item.title}</h3>
                          <p className="text-xs text-muted truncate mt-0.5">{item.subtitle}</p>
                        </div>

                        {item.tags?.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {item.tags.map((t) => (
                              <span
                                key={t}
                                className="rounded-md bg-primary/10 border border-primary/20 px-2 py-0.5 text-[10px] font-bold text-primary"
                              >
                                #{t}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="text-[11px] text-muted">
                          Updated {new Date(item.updatedAt || Date.now()).toLocaleDateString()}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="pt-3 border-t border-border flex flex-wrap items-center gap-1.5">
                        {item.kind === 'resume' ? (
                          <button
                            type="button"
                            onClick={() => navigate(`/builder/${item.id}`)}
                            className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground hover:brightness-110"
                          >
                            <ExternalLink className="h-3 w-3" /> Open
                          </button>
                        ) : item.kind === 'cover_letter' ? (
                          <button
                            type="button"
                            onClick={() => navigate('/career/assistant', { state: { coverLetter: item.raw } })}
                            className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground hover:brightness-110"
                          >
                            <ExternalLink className="h-3 w-3" /> Open
                          </button>
                        ) : (
                          <>
                            {isPreviewableDocument(item.raw?.mimeType, item.fileName) && (
                              <button
                                type="button"
                                onClick={() => handlePreviewDoc(item)}
                                className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-foreground hover:border-primary/40 hover:text-primary"
                              >
                                <Eye className="h-3 w-3" /> Preview
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDownloadDoc(item)}
                              className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground hover:brightness-110"
                            >
                              <Download className="h-3 w-3" /> Download
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setRenameItem(item);
                            setRenameValue(item.title);
                          }}
                          title="Rename"
                          aria-label={`Rename ${item.title}`}
                          className="p-2 rounded-xl border border-border bg-surface-elevated text-foreground hover:bg-surface-hover"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMoveItem(item);
                            setMoveTargetFolderId(item.folderId || '');
                          }}
                          title="Move to folder"
                          aria-label={`Move ${item.title} to folder`}
                          className="p-2 rounded-xl border border-border bg-surface-elevated text-foreground hover:bg-surface-hover"
                        >
                          <FolderInput className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTagItem(item);
                            setTagValues(item.tags || []);
                          }}
                          title="Edit tags"
                          aria-label={`Edit tags for ${item.title}`}
                          className="p-2 rounded-xl border border-border bg-surface-elevated text-foreground hover:bg-surface-hover"
                        >
                          <Tag className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openVersions(item)}
                          title="Version history"
                          aria-label={`Versions for ${item.title}`}
                          className="p-2 rounded-xl border border-border bg-surface-elevated text-foreground hover:bg-surface-hover"
                        >
                          <History className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleDuplicate(item)}
                          title="Duplicate"
                          aria-label={`Duplicate ${item.title}`}
                          className="p-2 rounded-xl border border-border bg-surface-elevated text-foreground hover:bg-surface-hover disabled:opacity-50"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => setConfirmDelete({ kind: 'item', target: item })}
                          title="Delete"
                          aria-label={`Delete ${item.title}`}
                          className="p-2 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 disabled:opacity-50 ml-auto"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Folder Create/Rename Modal */}
      {folderModal && (
        <div className="fixed inset-0 z-[2500] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Folder">
          <form onSubmit={handleSaveFolder} className="w-full max-w-md rounded-2xl border border-border bg-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-foreground">
                {folderModal.mode === 'create' ? (folderModal.parentId ? 'Create Subfolder' : 'Create Folder') : 'Rename Folder'}
              </h2>
              <button type="button" onClick={() => setFolderModal(null)} className="p-1 text-muted hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              autoFocus
              required
              maxLength={80}
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="Folder name (e.g. Backend Applications)"
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setFolderModal(null)} className="rounded-xl border border-border bg-surface-elevated px-4 py-2 text-xs font-bold text-foreground">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground">
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Upload Career Document Modal */}
      {uploadModalOpen && (
        <div className="fixed inset-0 z-[2500] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Upload Career Document">
          <form onSubmit={handleUploadDoc} className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-foreground">Upload Career Document</h2>
              <button type="button" onClick={() => setUploadModalOpen(false)} className="p-1 text-muted hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-muted">
              Files are stored privately and served only to your authenticated account (PDF, DOCX, TXT, MD, PNG, JPEG, WebP up to 10 MB).
            </p>
            <input
              type="file"
              accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp"
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                setUploadForm((p) => ({
                  ...p,
                  file,
                  title: p.title || (file ? file.name.replace(/\.[^.]+$/, '') : ''),
                }));
              }}
              className="w-full rounded-xl border border-dashed border-border bg-background p-3 text-xs text-foreground"
            />
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                value={uploadForm.title}
                onChange={(e) => setUploadForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Document title"
                className="rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
              <select
                value={uploadForm.docType}
                onChange={(e) => setUploadForm((p) => ({ ...p, docType: e.target.value }))}
                className="rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
              >
                {Object.entries(DOC_TYPE_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-muted mb-1">Tags</label>
              <TagInput
                tags={uploadForm.tags}
                onChange={(tags) => setUploadForm((p) => ({ ...p, tags }))}
                placeholder="Add tags..."
              />
            </div>
            <textarea
              rows={2}
              value={uploadForm.notes}
              onChange={(e) => setUploadForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Optional notes..."
              className="w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setUploadModalOpen(false)} className="rounded-xl border border-border bg-surface-elevated px-4 py-2 text-xs font-bold text-foreground">
                Cancel
              </button>
              <button type="submit" disabled={uploading} className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground disabled:opacity-50">
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
                {uploading ? 'Uploading...' : 'Upload Securely'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rename Document Modal */}
      {renameItem && (
        <div className="fixed inset-0 z-[2500] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Rename Document">
          <form onSubmit={handleRenameSubmit} className="w-full max-w-md rounded-2xl border border-border bg-card p-6 space-y-4">
            <h2 className="text-base font-bold text-foreground">Rename {renameItem.kindLabel}</h2>
            <input
              autoFocus
              required
              maxLength={200}
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRenameItem(null)} className="rounded-xl border border-border bg-surface-elevated px-4 py-2 text-xs font-bold text-foreground">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground">
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Move Folder Modal */}
      {moveItem && (
        <div className="fixed inset-0 z-[2500] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Move Document">
          <form onSubmit={handleMoveSubmit} className="w-full max-w-md rounded-2xl border border-border bg-card p-6 space-y-4">
            <h2 className="text-base font-bold text-foreground">Move &ldquo;{moveItem.title}&rdquo;</h2>
            <select
              aria-label="Target folder"
              value={moveTargetFolderId}
              onChange={(e) => setMoveTargetFolderId(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
            >
              <option value="">Root (No Folder)</option>
              {(overview.folders || []).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setMoveItem(null)} className="rounded-xl border border-border bg-surface-elevated px-4 py-2 text-xs font-bold text-foreground">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground">
                Move
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Tags Modal */}
      {tagItem && (
        <div className="fixed inset-0 z-[2500] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Edit Tags">
          <form onSubmit={handleTagsSubmit} className="w-full max-w-md rounded-2xl border border-border bg-card p-6 space-y-4">
            <h2 className="text-base font-bold text-foreground">Tags for &ldquo;{tagItem.title}&rdquo;</h2>
            <TagInput tags={tagValues} onChange={setTagValues} placeholder="Add tag and press Enter..." />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setTagItem(null)} className="rounded-xl border border-border bg-surface-elevated px-4 py-2 text-xs font-bold text-foreground">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground">
                Save Tags
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-[2500] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Confirm Delete">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 space-y-4">
            <h2 className="text-base font-bold text-foreground">
              Delete {confirmDelete.kind === 'folder' ? 'Folder' : confirmDelete.target.kindLabel}?
            </h2>
            <p className="text-xs text-muted">
              Are you sure you want to delete <strong className="text-foreground">{confirmDelete.target.name || confirmDelete.target.title}</strong>?
              {confirmDelete.kind === 'folder' && ' Documents inside will remain safely in your vault.'}
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDelete(null)} className="rounded-xl border border-border bg-surface-elevated px-4 py-2 text-xs font-bold text-foreground">
                Cancel
              </button>
              <button type="button" onClick={executeDelete} className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Resume Version History Modal (reused from Phase 3) */}
      <VersionHistoryModal
        open={Boolean(resumeVersionTarget)}
        onClose={() => setResumeVersionTarget(null)}
        resumeId={resumeVersionTarget?.id}
        token={token}
        user={user}
        title={resumeVersionTarget?.title}
        templateId={resumeVersionTarget?.templateId}
        currentData={resumeVersionTarget?.payload}
        onRestored={() => loadOverview()}
      />

      {/* Cover Letter / Uploaded Document Version History Modal */}
      {docVersionTarget && (
        <div className="fixed inset-0 z-[2500] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Document Versions">
          <div className="w-full max-w-xl rounded-3xl border border-border bg-card shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <div>
                <h2 className="text-base font-black text-foreground">Versions — {docVersionTarget.title}</h2>
                <p className="text-xs text-muted">Maintain and restore snapshots safely.</p>
              </div>
              <button type="button" onClick={() => setDocVersionTarget(null)} className="p-2 text-muted hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <form onSubmit={handleSaveDocVersion} className="space-y-2 rounded-2xl border border-border bg-surface-elevated p-4">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    value={versionLabel}
                    onChange={(e) => setVersionLabel(e.target.value)}
                    placeholder="Version label (e.g. Tailored for Stripe)"
                    className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                  />
                  <button
                    type="submit"
                    disabled={versionSaving}
                    className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground disabled:opacity-50"
                  >
                    {versionSaving ? 'Saving...' : docVersionTarget.kind === 'cover_letter' ? 'Save Snapshot' : 'Upload New Version'}
                  </button>
                </div>
                {docVersionTarget.kind === 'career_document' && (
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp"
                    onChange={(e) => setVersionFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-muted"
                  />
                )}
              </form>

              {versionsLoading ? (
                <div className="py-8 text-center text-xs text-muted">Loading versions...</div>
              ) : docVersions.length === 0 ? (
                <div className="py-8 text-center text-xs text-muted">No versions recorded yet.</div>
              ) : (
                <div className="space-y-2">
                  {docVersions.map((v) => (
                    <div key={v.id} className="rounded-2xl border border-border bg-surface-elevated p-3.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold text-foreground">
                          v{v.versionNumber} — {v.label || `Version ${v.versionNumber}`}
                        </div>
                        <div className="text-[11px] text-muted">
                          {new Date(v.createdAt).toLocaleString()}
                          {v.snapshot?.fileName ? ` • ${v.snapshot.fileName}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {docVersionTarget.kind === 'career_document' && (
                          <>
                            {isPreviewableDocument(
                              v.snapshot?.mimeType || docVersionTarget.raw?.mimeType,
                              v.snapshot?.fileName || docVersionTarget.fileName
                            ) && (
                              <button
                                type="button"
                                aria-label={`Preview version ${v.versionNumber}`}
                                onClick={() => handlePreviewDocVersion(docVersionTarget, v)}
                                className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 font-bold text-foreground hover:border-primary/40 hover:text-primary"
                              >
                                <Eye className="h-3 w-3" />
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`Download version ${v.versionNumber}`}
                              onClick={() => handleDownloadDocVersion(docVersionTarget, v)}
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 font-bold text-foreground"
                            >
                              <Download className="h-3 w-3" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          disabled={versionSaving}
                          onClick={() => handleRestoreDocVersion(v.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 font-bold text-foreground hover:border-primary/40 hover:text-primary"
                        >
                          <RotateCcw className="h-3 w-3" /> Restore
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Protected Inline Document Preview Modal */}
      <DocumentPreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
        onDownload={handleDownloadPreviewTarget}
      />

      {/* Import Resume Modal (reused from Phase 3) */}
      <ImportResumeModal
        open={importResumeOpen}
        onClose={() => setImportResumeOpen(false)}
        token={token}
        onImported={(importedPayload, meta) => {
          const derivedTitle =
            importedPayload?.basics?.fullName
              ? `${importedPayload.basics.fullName}'s Resume`
              : meta?.fileName?.replace(/\.(pdf|docx)$/i, '') || 'Imported Resume';
          navigate('/builder', { state: { importedPayload, importedTitle: derivedTitle } });
        }}
      />
    </div>
  );
}
