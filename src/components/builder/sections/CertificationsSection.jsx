import { Plus } from 'lucide-react';
import { EditorInput, ReorderableItemCard } from '../SectionFormControls.jsx';
import { newCertificationItem } from '../../../lib/resume/schemaV2.js';
import { isValidOptionalWebUrl } from '../../../lib/validators.js';
import { useTouchDevice } from '../../../lib/hooks/useTouchDevice.js';

export default function CertificationsSection({
  certifications = [],
  onChange,
  onMoveItem,
  onReorder,
}) {
  const isTouch = useTouchDevice();

  const updateAt = (idx, patch) => {
    const next = [...certifications];
    next[idx] = { ...next[idx], ...patch };
    onChange(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-foreground">Certifications</h2>
          <p className="text-xs text-muted mt-0.5">
            Showcase cloud, security, engineering, or industry credentials with verification links.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onChange((prev) => [...prev, newCertificationItem()], true)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-sm hover:opacity-95 transition shrink-0"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add Certification
        </button>
      </div>

      {certifications.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface/60 p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-foreground">No certifications added yet</p>
          <p className="text-xs text-muted">
            Add AWS, GCP, Azure, Scrum, PMP, or verified training credentials.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {certifications.map((cert, idx) => {
            const urlError =
              cert.credentialUrl && !isValidOptionalWebUrl(cert.credentialUrl)
                ? 'Enter a valid verification URL (https://...).'
                : '';

            return (
              <ReorderableItemCard
                key={cert.id || idx}
                index={idx}
                total={certifications.length}
                title={cert.name || `Certification #${idx + 1}`}
                subtitle={[cert.issuer, cert.issueDate].filter(Boolean).join(' • ')}
                isTouch={isTouch}
                onMoveUp={() => onMoveItem('certifications', idx, -1)}
                onMoveDown={() => onMoveItem('certifications', idx, 1)}
                onRemove={() =>
                  onChange(
                    certifications.filter((_, i) => i !== idx),
                    true
                  )
                }
                removeLabel={`Delete certification ${cert.name || idx + 1}`}
                onDragStart={
                  onReorder
                    ? (e) => e.dataTransfer.setData('text/plain', String(idx))
                    : undefined
                }
                onDragOver={onReorder ? (e) => e.preventDefault() : undefined}
                onDrop={
                  onReorder
                    ? (e) => {
                        e.preventDefault();
                        const from = Number(e.dataTransfer.getData('text/plain'));
                        if (Number.isFinite(from)) onReorder('certifications', from, idx);
                      }
                    : undefined
                }
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <EditorInput
                    label="Certification Name"
                    placeholder="e.g. AWS Solutions Architect — Associate"
                    value={cert.name || ''}
                    onChange={(e) => updateAt(idx, { name: e.target.value })}
                  />
                  <EditorInput
                    label="Issuing Organization"
                    placeholder="e.g. Amazon Web Services"
                    value={cert.issuer || ''}
                    onChange={(e) => updateAt(idx, { issuer: e.target.value })}
                  />
                  <EditorInput
                    label="Issue Date"
                    placeholder="e.g. May 2024"
                    value={cert.issueDate || ''}
                    onChange={(e) => updateAt(idx, { issueDate: e.target.value })}
                  />
                  <EditorInput
                    label="Expiry Date (optional)"
                    placeholder="e.g. May 2027 or Does not expire"
                    value={cert.expiryDate || ''}
                    onChange={(e) => updateAt(idx, { expiryDate: e.target.value })}
                  />
                  <EditorInput
                    label="Credential ID (optional)"
                    placeholder="e.g. ABC-123456"
                    value={cert.credentialId || ''}
                    onChange={(e) => updateAt(idx, { credentialId: e.target.value })}
                  />
                  <EditorInput
                    label="Credential URL (optional)"
                    placeholder="https://..."
                    error={urlError}
                    value={cert.credentialUrl || ''}
                    onChange={(e) => updateAt(idx, { credentialUrl: e.target.value })}
                  />
                </div>
              </ReorderableItemCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
