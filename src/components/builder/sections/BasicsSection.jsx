import { Camera, Link2, Loader2, Plus, Trash2 } from 'lucide-react';
import { EditorInput } from '../SectionFormControls.jsx';
import { makeId } from '../../../lib/resume/schemaV2.js';
import { isValidEmail, isValidOptionalWebUrl, isSafeImageSrc } from '../../../lib/validators.js';

const BASICS_FIELDS = [
  { key: 'fullName', label: 'Full Name', required: true, placeholder: 'e.g. Priya Nair', autoComplete: 'name' },
  { key: 'headline', label: 'Target Title / Headline', placeholder: 'e.g. Senior Full-Stack Engineer', autoComplete: 'organization-title' },
  { key: 'email', label: 'Email', required: true, placeholder: 'priya@example.com', type: 'email', autoComplete: 'email' },
  { key: 'phone', label: 'Phone', required: true, placeholder: '+91 98765 43210', type: 'tel', autoComplete: 'tel' },
  { key: 'location', label: 'Location', placeholder: 'Bengaluru, India' },
  { key: 'linkedin', label: 'LinkedIn URL', placeholder: 'linkedin.com/in/priyanair', isUrl: true },
  { key: 'github', label: 'GitHub URL', placeholder: 'github.com/priyanair', isUrl: true },
  { key: 'website', label: 'Portfolio / Website', placeholder: 'https://priyanair.dev', isUrl: true },
];

export default function BasicsSection({
  basics = {},
  onUpdateBasics,
  onPhotoUpload,
  uploadingPhoto = false,
}) {
  const emailValue = String(basics.email || '').trim();
  const emailError = emailValue && !isValidEmail(emailValue)
    ? 'Enter a valid email address (e.g. name@domain.com).'
    : '';

  const links = Array.isArray(basics.links) ? basics.links : [];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-foreground">Personal &amp; Contact Basics</h2>
        <p className="text-xs text-muted mt-0.5">
          Add accurate contact details and portfolio links so recruiters can reach you easily.
        </p>
      </div>

      {/* Profile Photo Upload */}
      <div className="rounded-xl border border-border bg-surface p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="h-16 w-16 rounded-2xl border border-border bg-surface-elevated overflow-hidden flex items-center justify-center shrink-0">
          {isSafeImageSrc(basics.photoUrl) ? (
            <img
              src={basics.photoUrl}
              alt={basics.fullName ? `${basics.fullName} profile photo` : 'Profile photo'}
              className="h-full w-full object-cover"
            />
          ) : (
            <Camera className="h-6 w-6 text-muted" aria-hidden="true" />
          )}
        </div>

        <div className="space-y-2 flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-bold text-foreground cursor-pointer hover:bg-surface-hover transition">
              {uploadingPhoto ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary-text" aria-hidden="true" />
                  Uploading...
                </>
              ) : (
                <>
                  <Camera className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
                  Upload Photo
                </>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={uploadingPhoto}
                onChange={(e) => onPhotoUpload?.(e.target.files?.[0])}
              />
            </label>

            {basics.photoUrl && (
              <>
                <label className="inline-flex min-h-[40px] items-center gap-2 text-xs font-medium text-foreground cursor-pointer px-1">
                  <input
                    type="checkbox"
                    checked={Boolean(basics.showPhoto)}
                    onChange={(e) => onUpdateBasics({ showPhoto: e.target.checked }, true)}
                    className="h-4 w-4 accent-primary"
                  />
                  Show on resume
                </label>
                <button
                  type="button"
                  onClick={() => onUpdateBasics({ photoUrl: '', showPhoto: false }, true)}
                  className="inline-flex min-h-[40px] items-center px-2 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:underline"
                >
                  Remove
                </button>
              </>
            )}
          </div>
          <p className="text-[11px] text-muted leading-relaxed">
            Photos are hidden on ATS Classic templates for best parser compatibility.
          </p>
        </div>
      </div>

      {/* Standard Contact Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {BASICS_FIELDS.map((f) => {
          const val = basics[f.key] || '';
          let fieldError = '';
          if (f.key === 'email') fieldError = emailError;
          if (f.isUrl && val.trim() && !isValidOptionalWebUrl(val)) {
            fieldError = 'Enter a valid web URL (e.g. https://example.com).';
          }

          return (
            <EditorInput
              key={f.key}
              label={f.label}
              required={f.required}
              type={f.type || 'text'}
              autoComplete={f.autoComplete}
              value={val}
              error={fieldError}
              placeholder={f.placeholder}
              onChange={(e) => onUpdateBasics({ [f.key]: e.target.value })}
            />
          );
        })}
      </div>

      {/* Custom Links */}
      <div className="pt-3 border-t border-border space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
            <Link2 className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" /> Custom Links
          </span>
          <button
            type="button"
            onClick={() =>
              onUpdateBasics(
                { links: [...links, { id: makeId(), label: '', url: '' }] },
                true
              )
            }
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-primary-text hover:bg-surface-hover transition"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add Link
          </button>
        </div>

        {links.length === 0 ? (
          <p className="text-xs text-muted">
            Optional links such as Dribbble, Behance, Kaggle, or Google Scholar.
          </p>
        ) : (
          <div className="space-y-3">
            {links.map((lnk, idx) => {
              const linkError =
                lnk.url && !isValidOptionalWebUrl(lnk.url)
                  ? 'Enter a valid URL starting with https:// or domain.'
                  : '';
              return (
                <div
                  key={lnk.id || idx}
                  className="grid grid-cols-1 sm:grid-cols-[0.42fr_1fr_auto] gap-2.5 items-start rounded-xl border border-border bg-surface p-3"
                >
                  <EditorInput
                    label="Label"
                    placeholder="e.g. Dribbble"
                    value={lnk.label || ''}
                    onChange={(e) => {
                      const next = [...links];
                      next[idx] = { ...lnk, label: e.target.value };
                      onUpdateBasics({ links: next });
                    }}
                  />
                  <EditorInput
                    label="URL"
                    placeholder="https://..."
                    value={lnk.url || ''}
                    error={linkError}
                    onChange={(e) => {
                      const next = [...links];
                      next[idx] = { ...lnk, url: e.target.value };
                      onUpdateBasics({ links: next });
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = links.filter((_, i) => i !== idx);
                      onUpdateBasics({ links: next }, true);
                    }}
                    aria-label={`Remove link ${lnk.label || idx + 1}`}
                    className="sm:mt-6 inline-flex h-11 w-full sm:w-11 items-center justify-center rounded-xl border border-border bg-surface-elevated text-error hover:bg-error/10 transition"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span className="sm:hidden ml-1.5 text-xs font-semibold">Remove Link</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
