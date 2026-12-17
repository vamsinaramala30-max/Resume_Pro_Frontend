import { useEffect, useMemo, useRef, useState } from 'react';
import { useSeo, injectJsonLd } from '../lib/seo.js';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { TEMPLATE_LIST, TEMPLATE_SAMPLES, SAMPLE_RESUME_DATA } from '../lib/templateSamples.js';
import { useAuth } from '../lib/authStore.js';
import { isPremiumUser as hasPremiumAccess } from '../lib/premium.js';
import { MM_TO_PX } from '../lib/resumeConfig.js';
import ResumePrintable from '../components/resume/ResumePrintable.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { Layout, Layers, Zap, Lock, Eye, Crown, Check } from 'lucide-react';
import {
  SegmentedTabs,
  StaggerGrid,
  StaggerItem,
  SpatialTiltSurface,
  InteractiveCarousel,
  RegistrationCorners,
} from '../components/ui/MotionPrimitives.jsx';
import { EDITORIAL_EASE, isMotionDomAvailable } from '../lib/motionConfig.js';

function ScaledTemplateThumb({ templateId, onClick, className = 'mb-4', overlay = null }) {
  const hostRef = useRef(null);
  const [scale, setScale] = useState(0.36);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const pagePx = 210 * MM_TO_PX;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(Math.min(0.6, Math.max(0.24, w / pagePx)));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={hostRef}
      className={`relative rounded-xl border border-border bg-white overflow-hidden cursor-pointer h-[260px] sm:h-[300px] ${className}`}
      onClick={onClick}
    >
      <div
        className="pointer-events-none select-none origin-top-left"
        style={{
          transform: `scale(${scale})`,
          width: '210mm',
        }}
      >
        <ResumePrintable
          data={SAMPLE_RESUME_DATA}
          templateId={templateId}
          showPageBreaks={false}
          elementId={`template-thumb-${templateId}`}
        />
      </div>
      {overlay}
    </div>
  );
}

function ScaledTemplateModalSheet({ templateId }) {
  const hostRef = useRef(null);
  const [scale, setScale] = useState(0.75);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const pagePx = 210 * MM_TO_PX;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(Math.min(0.95, Math.max(0.26, (w - 24) / pagePx)));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [templateId]);

  return (
    <div ref={hostRef} className="w-full overflow-auto rounded-2xl border border-border bg-surface-elevated p-3 sm:p-5">
      <div
        className="mx-auto"
        style={{
          width: `${210 * MM_TO_PX * scale}px`,
          minHeight: `${297 * MM_TO_PX * scale}px`,
        }}
      >
        <div
          className="origin-top-left"
          style={{
            transform: `scale(${scale})`,
            width: '210mm',
          }}
        >
          <ResumePrintable
            data={SAMPLE_RESUME_DATA}
            templateId={templateId}
            showPageBreaks={false}
            elementId={`template-modal-${templateId}`}
          />
        </div>
      </div>
    </div>
  );
}

export default function Templates() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState('all'); // all, free, premium
  const [viewMode, setViewMode] = useState('archive'); // archive, carousel
  const [previewTemplate, setPreviewTemplate] = useState(null);
  const canAnimate = isMotionDomAvailable();

  useSeo({
    title: 'Resume Templates | Resume PRO',
    description: 'Explore Resume PRO templates built for ATS-friendly parsing and executive typography.',
    canonicalUrl: typeof window !== 'undefined' ? window.location?.href : '',
  });

  injectJsonLd('templates-jsonld', {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Resume PRO templates',
  });

  const { user } = useAuth();
  const isPremium = hasPremiumAccess(user);

  const templatesToShow = useMemo(
    () =>
      TEMPLATE_LIST.filter((t) => {
        if (filter === 'free') return !t.premium;
        if (filter === 'premium') return t.premium;
        return true;
      }),
    [filter]
  );

  const handleUseTemplate = (templateId, premium) => {
    if (premium && !isPremium) {
      navigate('/plans', { state: { upgrade: true, fromTemplate: templateId } });
    } else {
      navigate('/builder', { state: { templateId } });
    }
  };

  return (
    <div className="px-4 sm:px-6 lg:px-8 pt-10 pb-20">
      <div className="mx-auto w-full max-w-none">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="space-y-2.5">
            <div className="text-primary-text font-mono text-xs flex items-center gap-2">
              <Layout className="h-3.5 w-3.5" aria-hidden="true" />
              Templates Gallery
            </div>
            <h1 className="font-display font-display-section font-normal text-foreground">
              Editorial templates,{' '}
              <em className="italic text-primary-text">ATS-safe</em>{' '}
              structure
            </h1>
            <p className="text-muted text-sm sm:text-base max-w-3xl leading-relaxed">
              Pick a layout and start editing immediately. Switch presets anytime in the workspace without losing a single field.
            </p>
          </div>

          {/* Filter & Layout Mode Controls */}
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedTabs
              ariaLabel="Filter resume templates"
              value={filter}
              onChange={setFilter}
              tabs={[
                { id: 'all', label: `All (${TEMPLATE_LIST.length})` },
                { id: 'free', label: 'Free (3)' },
                { id: 'premium', label: 'Pro (6)', icon: Crown },
              ]}
            />
            <SegmentedTabs
              ariaLabel="Template presentation view"
              value={viewMode}
              onChange={setViewMode}
              tabs={[
                { id: 'archive', label: 'Spread', icon: Layout },
                { id: 'carousel', label: 'Swipe Deck', icon: Layers },
              ]}
            />
          </div>
        </div>

        {/* Live Rendered Template Specimens */}
        {(() => {
          const renderTierPill = (t) => (
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${
                t.premium
                  ? 'bg-primary/10 text-primary-text border border-primary/25'
                  : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
              }`}
            >
              {t.premium ? (
                <>
                  <Crown className="h-3 w-3" aria-hidden="true" /> Pro
                </>
              ) : (
                <>
                  <Check className="h-3 w-3" aria-hidden="true" /> Free
                </>
              )}
            </span>
          );

          const renderUseButton = (t, isLocked) => (
            <button
              type="button"
              onClick={() => handleUseTemplate(t.id, t.premium)}
              className={`mt-5 min-h-[44px] flex w-full items-center justify-center gap-2 rounded-lg py-2.5 px-4 text-sm font-medium transition-[background-color,transform] duration-150 active:scale-[0.98] cursor-pointer ${
                isLocked
                  ? 'bg-primary/10 border border-primary/25 text-primary-text hover:bg-primary/15'
                  : 'bg-primary text-primary-foreground hover:bg-primary-hover'
              }`}
            >
              {isLocked ? (
                <>
                  <Zap className="h-4 w-4" aria-hidden="true" /> Unlock with Pro
                </>
              ) : (
                <>Use Template</>
              )}
            </button>
          );

          const renderSpecimenCard = (t, index, { allowTilt = true } = {}) => {
            const sample = TEMPLATE_SAMPLES[t.id] || {};
            const isLocked = t.premium && !isPremium;
            const cardInner = (
              <div className="group relative h-full flex flex-col rounded-2xl border border-border bg-card shadow-card p-5 hover:border-primary/45 transition-colors overflow-hidden">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] tabular-nums text-muted">
                      No. {String(index + 1).padStart(2, '0')}
                    </span>
                    {renderTierPill(t)}
                  </div>

                  <button
                    type="button"
                    onClick={() => setPreviewTemplate(t)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground hover:border-primary/40 cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Preview
                  </button>
                </div>

                <ScaledTemplateThumb
                  templateId={t.id}
                  onClick={() => setPreviewTemplate(t)}
                  overlay={
                    isLocked ? (
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/85 via-black/50 to-transparent flex items-center justify-between text-white">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                          <Lock className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" /> Pro Plan Required
                        </span>
                        <span className="text-[11px] text-white/85">Tap to preview</span>
                      </div>
                    ) : null
                  }
                />

                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    <h2 className="text-base font-medium text-foreground group-hover:text-primary-text transition-colors">
                      {t.label}
                    </h2>
                    <p className="text-xs text-muted mt-1 leading-relaxed">
                      {t.tagline || sample.tagline}
                    </p>
                  </div>
                  {renderUseButton(t, isLocked)}
                </div>
              </div>
            );
            return allowTilt ? (
              <SpatialTiltSurface key={t.id} maxTilt={1.7} className="h-full">
                {cardInner}
              </SpatialTiltSurface>
            ) : (
              <div key={t.id} className="h-full">
                {cardInner}
              </div>
            );
          };

          const [leadTemplate, ...restTemplates] = templatesToShow;
          const leadSample = leadTemplate ? TEMPLATE_SAMPLES[leadTemplate.id] || {} : {};
          const leadLocked = leadTemplate ? leadTemplate.premium && !isPremium : false;

          const body =
            viewMode === 'carousel' ? (
              <InteractiveCarousel
                ariaLabel="Interactive resume template carousel"
                desktopCols={2}
                tabletCols={2}
                mobileCols={1}
              >
                {templatesToShow.map((t, idx) => renderSpecimenCard(t, idx, { allowTilt: false }))}
              </InteractiveCarousel>
            ) : (
              <div className="space-y-8">
                {leadTemplate && (
                  <SpatialTiltSurface maxTilt={1.2}>
                    <div className="relative rounded-2xl border border-border bg-card shadow-card-hover p-5 sm:p-7 grid gap-6 lg:grid-cols-12 items-center overflow-hidden">
                      <RegistrationCorners className="hidden sm:block" />
                      <div className="lg:col-span-7 relative rounded-xl border border-border/80 atelier-dot-grid p-3 sm:p-4">
                        <ScaledTemplateThumb
                          templateId={leadTemplate.id}
                          className="mb-0"
                          onClick={() => setPreviewTemplate(leadTemplate)}
                          overlay={
                            leadLocked ? (
                              <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/85 via-black/50 to-transparent flex items-center justify-between text-white">
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                                  <Lock className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" /> Pro Plan Required
                                </span>
                                <span className="text-[11px] text-white/85">Tap to inspect full sheet</span>
                              </div>
                            ) : null
                          }
                        />
                      </div>

                      <div className="lg:col-span-5 flex flex-col justify-between space-y-5">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs text-primary-text">
                              SPECIMEN NO. 01 · LEAD PRESET
                            </span>
                            {renderTierPill(leadTemplate)}
                          </div>
                          <h2 className="font-display text-2xl sm:text-3xl font-normal text-foreground">
                            {leadTemplate.label}
                          </h2>
                          <p className="text-sm text-muted leading-relaxed">
                            {leadTemplate.tagline || leadSample.tagline}
                          </p>
                          <div className="border-t border-border pt-3 grid grid-cols-2 gap-3 font-mono text-[11px]">
                            <div>
                              <span className="block text-muted">Sheet Ratio</span>
                              <span className="text-foreground">A4 · 210 × 297 mm</span>
                            </div>
                            <div>
                              <span className="block text-muted">Parser Structure</span>
                              <span className="text-foreground">Single-Flow ATS</span>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          <button
                            type="button"
                            onClick={() => setPreviewTemplate(leadTemplate)}
                            className="min-h-[42px] w-full inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-surface px-4 py-2 text-xs font-medium text-foreground hover:border-primary/40 transition-colors cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Inspect Full A4 Sheet
                          </button>
                          {renderUseButton(leadTemplate, leadLocked)}
                        </div>
                      </div>
                    </div>
                  </SpatialTiltSurface>
                )}

                {restTemplates.length > 0 && (
                  <StaggerGrid
                    stagger={0.045}
                    once={true}
                    className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    {restTemplates.map((t, idx) => (
                      <StaggerItem key={t.id} className="h-full">
                        {renderSpecimenCard(t, idx + 1)}
                      </StaggerItem>
                    ))}
                  </StaggerGrid>
                )}
              </div>
            );

          if (!canAnimate) {
            return body;
          }

          return (
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${filter}-${viewMode}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: EDITORIAL_EASE }}
              >
                {body}
              </motion.div>
            </AnimatePresence>
          );
        })()}
      </div>

      {/* Full Template Sample Preview Modal */}
      <Modal
        open={Boolean(previewTemplate)}
        onClose={() => setPreviewTemplate(null)}
        size="xl"
        title={previewTemplate?.label || 'Template Preview'}
        description={previewTemplate?.tagline || ''}
        footer={
          previewTemplate && (
            <button
              type="button"
              onClick={() => {
                const tpl = previewTemplate;
                setPreviewTemplate(null);
                handleUseTemplate(tpl.id, tpl.premium);
              }}
              className="min-h-[42px] rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover transition-colors cursor-pointer"
            >
              {previewTemplate.premium && !isPremium ? 'Upgrade to Use' : 'Use This Template'}
            </button>
          )
        }
      >
        {previewTemplate && <ScaledTemplateModalSheet templateId={previewTemplate.id} />}
      </Modal>
    </div>
  );
}
