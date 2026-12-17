import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Mail,
  Sparkles,
  Loader2,
  Save,
  Download,
  FileText,
  Copy,
  Check,
  AlertCircle,
  RefreshCw,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  apiAICoverLetter,
  apiAIDeterministic,
  apiAIImprove,
  apiListCoverLetters,
  apiSaveCoverLetter,
  apiUpdateCoverLetter,
  apiDeleteCoverLetter,
} from '../../lib/api.js';
import { readJSON, writeJSON } from '../../lib/storage.js';
import AIQuotaBadge from './AIQuotaBadge.jsx';

const LOCAL_LETTERS_KEY = 'resumeProCoverLettersV1';

const EMPTY_LETTER = {
  id: null,
  title: 'Cover Letter',
  targetRole: '',
  companyName: '',
  hiringManager: '',
  tone: 'professional',
  additionalNotes: '',
  subject: '',
  greeting: 'Dear Hiring Manager,',
  body: '',
  signOff: '',
  highlightsUsed: [],
};

export default function CoverLetterPanel({
  data,
  resumeId,
  user,
  token,
  aiQuota,
  onQuotaUpdate,
  onRequireAuth,
  addToast,
}) {
  const [letter, setLetter] = useState(() => ({
    ...EMPTY_LETTER,
    targetRole: data.meta?.targetRole || data.basics?.headline || '',
    signOff: data.basics?.fullName ? `Sincerely,\n${data.basics.fullName}` : 'Sincerely,',
  }));
  const [savedList, setSavedList] = useState(() => readJSON(LOCAL_LETTERS_KEY, []) || []);
  const [busy, setBusy] = useState(''); // '' | 'generate' | 'grammar' | 'save' | 'pdf' | 'docx'
  const [error, setError] = useState('');
  const [limitationNote, setLimitationNote] = useState('');
  const [copied, setCopied] = useState(false);
  const aiInFlightRef = useRef(false);

  const loadSaved = useCallback(async () => {
    const local = readJSON(LOCAL_LETTERS_KEY, []) || [];
    if (!token) {
      setSavedList(local);
      return;
    }
    try {
      const res = await apiListCoverLetters();
      if (Array.isArray(res?.coverLetters) && !res.storageUnavailable) {
        setSavedList(res.coverLetters);
      } else {
        setSavedList(local);
      }
    } catch {
      setSavedList(local);
    }
  }, [token]);

  useEffect(() => {
    loadSaved();
  }, [loadSaved]);

  const persistLocalFallback = (item) => {
    const existing = readJSON(LOCAL_LETTERS_KEY, []) || [];
    const localId = item.id || `local-${Date.now()}`;
    const record = { ...item, id: localId, updatedAt: new Date().toISOString() };
    const next = [record, ...existing.filter((x) => x.id !== localId)].slice(0, 20);
    writeJSON(LOCAL_LETTERS_KEY, next);
    setSavedList(next);
    setLetter((prev) => ({ ...prev, id: localId }));
    return record;
  };

  const handleGenerate = async () => {
    if (aiInFlightRef.current || busy) return;
    if (!token) {
      onRequireAuth?.();
      return;
    }
    aiInFlightRef.current = true;
    setBusy('generate');
    setError('');
    setLimitationNote('');
    const payload = {
      resumeData: data,
      jobDescription: data?.meta?.targetJobDescription || '',
      targetRole: letter.targetRole || data?.meta?.targetRole || data?.basics?.headline || '',
      companyName: letter.companyName,
      hiringManager: letter.hiringManager,
      tone: letter.tone,
      additionalNotes: letter.additionalNotes,
    };
    try {
      let res;
      if (aiQuota?.available === false) {
        res = await apiAIDeterministic('cover-letter', payload);
      } else {
        try {
          res = await apiAICoverLetter(payload);
        } catch (primaryErr) {
          if (primaryErr?.code === 'AI_UNAVAILABLE') {
            res = await apiAIDeterministic('cover-letter', payload);
          } else {
            throw primaryErr;
          }
        }
      }
      if (res?.aiUsage) onQuotaUpdate?.(res.aiUsage);
      if (res?.source === 'deterministic' && res?.limitation) {
        setLimitationNote(res.limitation);
      }
      if (res?.coverLetter) {
        const cl = res.coverLetter;
        setLetter((prev) => ({
          ...prev,
          title:
            prev.companyName || prev.targetRole
              ? `${prev.targetRole || 'Role'}${prev.companyName ? ` — ${prev.companyName}` : ''}`
              : 'Tailored Cover Letter',
          subject: cl.subject || prev.subject,
          greeting: cl.greeting || prev.greeting,
          body: cl.body || '',
          signOff: cl.signOff || prev.signOff,
          highlightsUsed: cl.highlightsUsed || [],
        }));
        addToast?.('success', 'Cover Letter Drafted', 'Review, edit, save, or export your cover letter.');
      }
    } catch (err) {
      setError(err?.message || 'Unable to generate cover letter.');
    } finally {
      aiInFlightRef.current = false;
      setBusy('');
    }
  };

  const handleGrammarPolish = async () => {
    if (aiInFlightRef.current || busy || !token || !letter.body.trim()) return;
    aiInFlightRef.current = true;
    setBusy('grammar');
    setError('');
    try {
      let res;
      if (aiQuota?.available === false) {
        res = await apiAIDeterministic('improve', {
          content: letter.body,
          section: 'other',
          mode: 'grammar',
          context: { targetRole: letter.targetRole },
        });
      } else {
        try {
          res = await apiAIImprove(letter.body, 'other', { targetRole: letter.targetRole }, 'grammar');
        } catch (primaryErr) {
          if (primaryErr?.code === 'AI_UNAVAILABLE') {
            res = await apiAIDeterministic('improve', {
              content: letter.body,
              section: 'other',
              mode: 'grammar',
              context: { targetRole: letter.targetRole },
            });
          } else {
            throw primaryErr;
          }
        }
      }
      if (res?.aiUsage) onQuotaUpdate?.(res.aiUsage);
      if (res?.source === 'deterministic' && res?.limitation) {
        setLimitationNote(res.limitation);
      }
      if (res?.improved) {
        setLetter((prev) => ({ ...prev, body: res.improved }));
        addToast?.('success', 'Grammar Polished', res.explanation || 'Clarity and grammar refined.');
      }
    } catch (err) {
      setError(err?.message || 'Unable to polish cover letter.');
    } finally {
      aiInFlightRef.current = false;
      setBusy('');
    }
  };

  const handleSave = async () => {
    if (!letter.body.trim()) {
      setError('Generate or write a cover letter body before saving.');
      return;
    }
    setBusy('save');
    setError('');
    const payload = {
      resumeId: resumeId || null,
      title: letter.title.trim() || 'Cover Letter',
      targetRole: letter.targetRole,
      companyName: letter.companyName,
      tone: letter.tone,
      subject: letter.subject,
      greeting: letter.greeting,
      body: letter.body,
      signOff: letter.signOff,
      highlightsUsed: letter.highlightsUsed || [],
    };

    if (!token) {
      persistLocalFallback(letter);
      addToast?.('success', 'Saved Locally', 'Cover letter saved in your browser.');
      setBusy('');
      return;
    }

    try {
      const isCloudUuid = typeof letter.id === 'string' && /^[0-9a-f-]{36}$/i.test(letter.id);
      const res = isCloudUuid
        ? await apiUpdateCoverLetter(letter.id, payload)
        : await apiSaveCoverLetter(payload);
      if (res?.coverLetter) {
        setLetter((prev) => ({ ...prev, id: res.coverLetter.id }));
        await loadSaved();
        addToast?.('success', 'Saved to Cloud', 'Cover letter saved to your account.');
      }
    } catch (err) {
      if (err?.code === 'COVER_LETTER_STORAGE_UNAVAILABLE') {
        persistLocalFallback(letter);
        addToast?.('info', 'Saved Locally', 'Cloud cover letter table not migrated yet; saved locally.');
      } else {
        setError(err?.message || 'Unable to save cover letter.');
      }
    } finally {
      setBusy('');
    }
  };

  const handleDeleteSaved = async (item) => {
    const isCloudUuid = typeof item.id === 'string' && /^[0-9a-f-]{36}$/i.test(item.id);
    if (token && isCloudUuid) {
      try {
        await apiDeleteCoverLetter(item.id);
        setSavedList((prev) => prev.filter((x) => x.id !== item.id));
        if (letter.id === item.id) setLetter((prev) => ({ ...prev, id: null }));
        addToast?.('success', 'Deleted', 'Cover letter removed.');
        return;
      } catch (err) {
        setError(err?.message || 'Could not delete cover letter.');
        return;
      }
    }
    const local = (readJSON(LOCAL_LETTERS_KEY, []) || []).filter((x) => x.id !== item.id);
    writeJSON(LOCAL_LETTERS_KEY, local);
    setSavedList(local);
    if (letter.id === item.id) setLetter((prev) => ({ ...prev, id: null }));
  };

  const handleExportPdf = async () => {
    if (!letter.body.trim()) return;
    setBusy('pdf');
    try {
      const { exportCoverLetterToPdf } = await import('../../lib/export/coverLetterExporter.js');
      const res = await exportCoverLetterToPdf(letter, { candidate: data.basics });
      addToast?.('success', 'PDF Exported', `Downloaded ${res.filename}`);
    } catch (err) {
      addToast?.('error', 'Export Failed', err?.message || 'Could not export PDF.');
    } finally {
      setBusy('');
    }
  };

  const handleExportDocx = async () => {
    if (!letter.body.trim()) return;
    setBusy('docx');
    try {
      const { exportCoverLetterToDocx } = await import('../../lib/export/coverLetterExporter.js');
      const res = await exportCoverLetterToDocx(letter, { candidate: data.basics });
      addToast?.('success', 'DOCX Exported', `Downloaded ${res.filename}`);
    } catch (err) {
      addToast?.('error', 'Export Failed', err?.message || 'Could not export DOCX.');
    } finally {
      setBusy('');
    }
  };

  const handleCopy = async () => {
    const full = [
      letter.subject ? `Subject: ${letter.subject}` : '',
      letter.greeting,
      letter.body,
      letter.signOff,
    ]
      .filter(Boolean)
      .join('\n\n');
    await navigator.clipboard.writeText(full);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const wordCount = letter.body.trim() ? letter.body.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-foreground flex items-center gap-2">
            <Mail className="w-4 h-4 text-primary" />
            AI Cover Letter Generator
          </h3>
          <p className="text-xs text-muted">
            Generates a tailored letter strictly from your actual resume experience, projects, and skills.
          </p>
        </div>
        {user && (
          <AIQuotaBadge
            usage={aiQuota?.usage}
            available={aiQuota?.available}
            loading={aiQuota?.loading}
            error={aiQuota?.error}
            onRefresh={aiQuota?.refresh}
            compact
          />
        )}
      </div>

      {/* Inputs */}
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-bold uppercase text-muted mb-1">Target Role</label>
          <input
            value={letter.targetRole}
            onChange={(e) => setLetter((p) => ({ ...p, targetRole: e.target.value }))}
            placeholder="e.g. Senior Backend Engineer"
            className="w-full rounded-xl bg-background border border-border px-3 py-2 text-base sm:text-sm text-foreground outline-none focus:border-primary"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase text-muted mb-1">Company Name</label>
          <input
            value={letter.companyName}
            onChange={(e) => setLetter((p) => ({ ...p, companyName: e.target.value }))}
            placeholder="e.g. Acme Cloud"
            className="w-full rounded-xl bg-background border border-border px-3 py-2 text-base sm:text-sm text-foreground outline-none focus:border-primary"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase text-muted mb-1">Hiring Manager (Optional)</label>
          <input
            value={letter.hiringManager}
            onChange={(e) => setLetter((p) => ({ ...p, hiringManager: e.target.value }))}
            placeholder="e.g. Ms. Ananya Rao"
            className="w-full rounded-xl bg-background border border-border px-3 py-2 text-base sm:text-sm text-foreground outline-none focus:border-primary"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase text-muted mb-1">Tone</label>
          <select
            value={letter.tone}
            onChange={(e) => setLetter((p) => ({ ...p, tone: e.target.value }))}
            className="w-full rounded-xl bg-background border border-border px-3 py-2 text-base sm:text-sm text-foreground outline-none focus:border-primary"
          >
            <option value="professional">Professional</option>
            <option value="enthusiastic">Enthusiastic</option>
            <option value="concise">Concise</option>
            <option value="executive">Executive</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-bold uppercase text-muted mb-1">
          Why This Company / Extra Notes (Optional)
        </label>
        <input
          value={letter.additionalNotes}
          onChange={(e) => setLetter((p) => ({ ...p, additionalNotes: e.target.value }))}
          placeholder="e.g. Interested in their distributed payments platform..."
          className="w-full rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleGenerate}
          disabled={Boolean(busy)}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground hover:brightness-110 transition disabled:opacity-50"
        >
          {busy === 'generate' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {busy === 'generate' ? 'Drafting...' : user ? 'Generate Cover Letter' : 'Sign In to Generate'}
        </button>

        {letter.body.trim() && (
          <button
            type="button"
            onClick={handleGrammarPolish}
            disabled={Boolean(busy)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-xs font-bold text-foreground hover:bg-surface-hover disabled:opacity-50"
          >
            {busy === 'grammar' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5 text-primary" />}
            Fix Grammar
          </button>
        )}
      </div>

      {limitationNote && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
          <strong>Rule-Based Mode:</strong> {limitationNote}
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-400 flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 min-w-0 flex-1">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="break-words">{error}</span>
          </span>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={Boolean(busy)}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1 font-bold shrink-0"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" /> Retry
          </button>
        </div>
      )}

      {/* Editable Letter Canvas */}
      <div className="rounded-2xl border border-border bg-surface-elevated p-4 space-y-3">
        <div className="grid sm:grid-cols-2 gap-2.5">
          <input
            aria-label="Cover letter title"
            placeholder="Saved Letter Title"
            value={letter.title}
            onChange={(e) => setLetter((p) => ({ ...p, title: e.target.value }))}
            className="rounded-xl bg-background border border-border px-3 py-2 text-xs font-bold text-foreground"
          />
          <input
            aria-label="Cover letter subject"
            placeholder="Email Subject Line"
            value={letter.subject}
            onChange={(e) => setLetter((p) => ({ ...p, subject: e.target.value }))}
            className="rounded-xl bg-background border border-border px-3 py-2 text-xs text-foreground"
          />
        </div>

        <input
          aria-label="Greeting"
          placeholder="Dear Hiring Manager,"
          value={letter.greeting}
          onChange={(e) => setLetter((p) => ({ ...p, greeting: e.target.value }))}
          className="w-full rounded-xl bg-background border border-border px-3 py-2 text-sm text-foreground"
        />

        <textarea
          rows={9}
          aria-label="Cover letter body"
          placeholder="Generate a tailored cover letter or write/edit your paragraphs here..."
          value={letter.body}
          onChange={(e) => setLetter((p) => ({ ...p, body: e.target.value }))}
          className="w-full rounded-xl bg-background border border-border p-3.5 text-sm text-foreground leading-relaxed outline-none focus:border-primary"
        />

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <textarea
            rows={2}
            aria-label="Sign-off"
            placeholder="Sincerely,&#10;Your Name"
            value={letter.signOff}
            onChange={(e) => setLetter((p) => ({ ...p, signOff: e.target.value }))}
            className="flex-1 min-w-[200px] rounded-xl bg-background border border-border px-3 py-2 text-xs text-foreground"
          />
          <span className="text-[11px] text-muted">{wordCount} words</span>
        </div>

        {letter.highlightsUsed?.length > 0 && (
          <div className="rounded-xl border border-border bg-card p-3 text-xs space-y-1">
            <div className="font-bold text-foreground">Resume Highlights Referenced</div>
            <ul className="list-disc pl-4 text-muted space-y-0.5">
              {letter.highlightsUsed.map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleSave}
            disabled={Boolean(busy) || !letter.body.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-bold text-foreground hover:bg-surface-hover disabled:opacity-50"
          >
            {busy === 'save' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5 text-primary" />}
            Save
          </button>
          <button
            type="button"
            onClick={handleCopy}
            disabled={!letter.body.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-bold text-foreground hover:bg-surface-hover disabled:opacity-50"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-primary" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={handleExportDocx}
            disabled={Boolean(busy) || !letter.body.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-bold text-foreground hover:bg-surface-hover disabled:opacity-50"
          >
            {busy === 'docx' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5 text-primary" />}
            DOCX
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={Boolean(busy) || !letter.body.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground hover:brightness-110 disabled:opacity-50"
          >
            {busy === 'pdf' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            PDF
          </button>
        </div>
      </div>

      {/* Saved Cover Letters */}
      {savedList.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-muted">
            Saved Cover Letters ({savedList.length})
          </div>
          <div className="space-y-2">
            {savedList.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <button
                  type="button"
                  onClick={() =>
                    setLetter({
                      ...EMPTY_LETTER,
                      ...item,
                    })
                  }
                  className="text-left flex-1 min-w-0"
                >
                  <div className="font-bold text-foreground truncate">{item.title || 'Cover Letter'}</div>
                  <div className="text-[11px] text-muted truncate">
                    {[item.targetRole, item.companyName].filter(Boolean).join(' • ') || 'Draft'}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteSaved(item)}
                  aria-label="Delete saved cover letter"
                  className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
