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
import { Layout, Zap, Lock, Eye, Crown, Check } from 'lucide-react';

function ScaledTemplateThumb({ templateId, onClick }) {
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
      className="relative rounded-2xl border border-border bg-slate-100 overflow-hidden mb-4 cursor-pointer h-[260px] sm:h-[300px]"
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
  const [previewTemplate, setPreviewTemplate] = useState(null);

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
          <div className="space-y-3">
            <div className="text-primary-text font-black text-xs sm:text-sm uppercase tracking-[0.22em] flex items-center gap-2">
              <Layout className="h-4 w-4" aria-hidden="true" />
              Templates Explorer
            </div>
            <h1 className="text-3xl min-[375px]:text-4xl sm:text-5xl font-black tracking-tight text-foreground">
              Luxury templates,{' '}
              <span className="bg-gradient-to-r from-amber-500 to-yellow-600 dark:from-amber-400 dark:to-yellow-500 bg-clip-text text-transparent">
                ATS-safe
              </span>{' '}
              structure
            </h1>
            <p className="text-muted text-sm sm:text-base max-w-3xl leading-relaxed">
              Pick a style and build instantly. Switch templates anytime in the editor without losing a single field of your resume.
            </p>
          </div>

          {/* Filter Controls */}
          <div className="flex flex-wrap items-center bg-surface-elevated p-1.5 rounded-2xl border border-border w-full sm:w-fit gap-1">
            {[
              { id: 'all', label: `All (${TEMPLATE_LIST.length})` },
              { id: 'free', label: 'Free (3)' },
              { id: 'premium', label: 'Premium (6)', icon: Crown },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`min-h-[40px] flex-1 sm:flex-none justify-center px-3.5 sm:px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5 ${
                    filter === item.id
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted hover:text-foreground hover:bg-surface-hover'
                  }`}
                >
                  {Icon ? <Icon className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Rendered Template Grid */}
        <AnimatePresence mode="wait">
          <motion.div
            key={filter}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.2 }}
            className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            {templatesToShow.map((t) => {
              const sample = TEMPLATE_SAMPLES[t.id] || {};
              const isLocked = t.premium && !isPremium;

              return (
                <section
                  key={t.id}
                  className="group relative flex flex-col rounded-3xl border border-border bg-card shadow-card p-5 hover:shadow-card-hover hover:border-primary/40 transition-all duration-300 overflow-hidden"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ${
                        t.premium
                          ? 'bg-primary/15 text-primary-text border border-primary/25'
                          : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
                      }`}
                    >
                      {t.premium ? (
                        <>
                          <Crown className="h-3 w-3" aria-hidden="true" /> Premium
                        </>
                      ) : (
                        <>
                          <Check className="h-3 w-3" aria-hidden="true" /> Free
                        </>
                      )}
                    </span>

                    <button
                      type="button"
                      onClick={() => setPreviewTemplate(t)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-semibold text-foreground hover:border-primary/40"
                    >
                      <Eye className="h-3 w-3" aria-hidden="true" /> Preview
                    </button>
                  </div>

                  {/* Live Scaled A4 Miniature Preview */}
                  <div className="relative">
                    <ScaledTemplateThumb
                      templateId={t.id}
                      onClick={() => setPreviewTemplate(t)}
                    />
                    {isLocked && (
                      <div className="pointer-events-none absolute inset-x-0 bottom-4 rounded-b-2xl p-3 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-center justify-between text-white">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                          <Lock className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" /> Pro Plan Required
                        </span>
                        <span className="text-[10px] text-white/80">Tap to preview</span>
                      </div>
                    )}
                  </div>

                  {/* Metadata */}
                  <div className="flex-1 flex flex-col justify-between">
                    <div>
                      <h2 className="text-base font-black text-foreground group-hover:text-primary-text transition-colors">
                        {t.label}
                      </h2>
                      <p className="text-xs text-muted mt-1 leading-relaxed">
                        {t.tagline || sample.tagline}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleUseTemplate(t.id, t.premium)}
                      className={`mt-5 min-h-[44px] flex w-full items-center justify-center gap-2 rounded-2xl py-3 px-4 text-xs font-black uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                        isLocked
                          ? 'bg-primary/15 border border-primary/25 text-primary-text hover:bg-primary/25'
                          : 'bg-foreground text-background hover:bg-primary hover:text-primary-foreground hover:shadow-lg hover:shadow-primary/20'
                      }`}
                    >
                      {isLocked ? (
                        <>
                          <Zap className="h-3.5 w-3.5" aria-hidden="true" /> Unlock with Premium
                        </>
                      ) : (
                        <>Use Template</>
                      )}
                    </button>
                  </div>
                </section>
              );
            })}
          </motion.div>
        </AnimatePresence>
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
              className="min-h-[42px] rounded-xl bg-primary px-5 py-2 text-xs font-bold text-primary-foreground hover:brightness-110 transition"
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
