import { useEffect, useState } from 'react';
import { AlertCircle, Download, Loader2 } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import { apiFetchProtectedPreview } from '../../lib/apiCareer.js';
import { getPreviewKind } from '../../lib/career/careerHelpers.js';

async function decodeBlobAsUtf8(blob) {
  if (typeof blob.arrayBuffer === 'function') {
    const buffer = await blob.arrayBuffer();
    return new TextDecoder('utf-8', { fatal: false }).decode(buffer);
  }
  if (typeof blob.text === 'function') {
    return blob.text();
  }
  return '';
}

export default function DocumentPreviewModal({ target, onClose, onDownload }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [previewKind, setPreviewKind] = useState(null);
  const [objectUrl, setObjectUrl] = useState('');
  const [textContent, setTextContent] = useState('');

  useEffect(() => {
    let cancelled = false;
    let activeUrl = '';

    async function loadPreview() {
      if (!target?.previewPath) {
        setLoading(false);
        setError('');
        setPreviewKind(null);
        setObjectUrl('');
        setTextContent('');
        return;
      }

      setLoading(true);
      setError('');
      setPreviewKind(null);
      setObjectUrl('');
      setTextContent('');

      try {
        const { blob, mimeType } = await apiFetchProtectedPreview(
          target.previewPath,
          target.fileName || 'document'
        );
        if (cancelled) return;

        // Strictly validate against the server-supplied Content-Type header; never trust client metadata.
        const kind = getPreviewKind(mimeType);
        if (!kind) {
          setError('Inline preview is not supported for this file format or response content type. Please download it instead.');
          setLoading(false);
          return;
        }

        if (kind === 'text') {
          const decoded = await decodeBlobAsUtf8(blob);
          if (cancelled) return;
          setTextContent(decoded);
          setPreviewKind('text');
          setLoading(false);
          return;
        }

        const safeBlob = blob.type === mimeType ? blob : new Blob([blob], { type: mimeType });
        activeUrl = URL.createObjectURL(safeBlob);
        setObjectUrl(activeUrl);
        setPreviewKind(kind);
        setLoading(false);
      } catch (err) {
        if (cancelled) return;
        setError(err?.message || 'Unable to load preview for this document.');
        setLoading(false);
      }
    }

    loadPreview();

    return () => {
      cancelled = true;
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl);
      }
    };
  }, [target]);

  const footer = target ? (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="truncate text-xs text-muted">
        {target.fileName || ''}
      </span>
      <div className="flex items-center gap-2">
        {target.downloadPath && onDownload && (
          <button
            type="button"
            onClick={() => onDownload(target)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground hover:brightness-110"
          >
            <Download className="h-3.5 w-3.5" /> Download
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-border px-3.5 py-2 text-xs font-semibold text-foreground hover:border-foreground/40"
        >
          Close
        </button>
      </div>
    </div>
  ) : null;

  return (
    <Modal
      open={Boolean(target)}
      onClose={onClose}
      title={target?.title || 'Document Preview'}
      description={target?.mimeType ? `Format: ${target.mimeType}` : undefined}
      size="xl"
      footer={footer}
    >
      {loading ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center gap-2 text-xs text-muted">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <span>Loading protected preview...</span>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-surface-elevated p-8 text-center">
          <AlertCircle className="h-6 w-6 text-amber-500" />
          <p className="max-w-md text-sm font-medium text-foreground">{error}</p>
          {target?.downloadPath && onDownload && (
            <button
              type="button"
              onClick={() => onDownload(target)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110"
            >
              <Download className="h-3.5 w-3.5" /> Download File
            </button>
          )}
        </div>
      ) : previewKind === 'image' && objectUrl ? (
        <div className="flex max-h-[70vh] items-center justify-center overflow-auto rounded-2xl border border-border bg-surface-elevated p-4">
          <img
            src={objectUrl}
            alt={target?.fileName || target?.title || 'Document preview'}
            className="max-h-[64vh] max-w-full rounded-xl object-contain"
          />
        </div>
      ) : previewKind === 'pdf' && objectUrl ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface-elevated">
          <iframe
            title={target?.fileName || target?.title || 'PDF Preview'}
            src={objectUrl}
            className="h-[70vh] w-full bg-white"
          />
        </div>
      ) : previewKind === 'text' ? (
        <pre className="max-h-[68vh] overflow-auto whitespace-pre-wrap break-words rounded-2xl border border-border bg-surface-elevated p-4 font-mono text-xs leading-relaxed text-foreground">
          {textContent || '(Empty document)'}
        </pre>
      ) : null}
    </Modal>
  );
}
