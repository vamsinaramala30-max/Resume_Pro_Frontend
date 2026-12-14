import { useState, useMemo } from 'react';
import { useSeo, injectJsonLd } from '../lib/seo.js';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { TEMPLATE_LIST, TEMPLATE_SAMPLES, SAMPLE_RESUME_DATA } from '../lib/templateSamples.js';
import { readJSON, STORAGE_KEYS } from '../lib/storage.js';
import { isPremiumUser as hasPremiumAccess } from '../lib/premium.js';
import ResumePrintable from '../components/resume/ResumePrintable.jsx';
import { Layout, Zap, Lock, Eye, X, Crown, Check } from 'lucide-react';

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

  const auth = readJSON(STORAGE_KEYS.auth, null);
  const isPremium = hasPremiumAccess(auth?.user);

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
            <div className="text-primary font-black text-sm uppercase tracking-[0.25em] flex items-center gap-2">
              <Layout className="h-4 w-4" />
              Templates Explorer
            </div>
            <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-foreground">
              Luxury templates,{' '}
              <span className="bg-gradient-to-r from-amber-400 to-yellow-500 bg-clip-text text-transparent">
                ATS-safe
              </span>{' '}
              structure
            </h1>
            <p className="text-muted-foreground text-base max-w-3xl leading-relaxed">
              Pick a style and build instantly. Switch templates anytime in the editor without losing a single field of your resume.
            </p>
          </div>

          {/* Filter Controls */}
          <div className="flex items-center bg-surface-elevated p-1.5 rounded-2xl border border-border w-fit">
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
                  className={`px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5 ${
                    filter === item.id
                      ? 'bg-primary text-primary-foreground shadow-lg'
                      : 'text-muted-foreground hover:text-foreground hover:bg-surface-hover'
                  }`}
                >
                  {Icon ? <Icon className="h-3.5 w-3.5" /> : null}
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
                          ? 'bg-primary/10 text-primary border border-primary/20'
                          : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                      }`}
                    >
                      {t.premium ? (
                        <>
                          <Crown className="h-3 w-3" /> Premium
                        </>
                      ) : (
                        <>
                          <Check className="h-3 w-3" /> Free
                        </>
                      )}
                    </span>

                    <button
                      type="button"
                      onClick={() => setPreviewTemplate(t)}
                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-semibold text-foreground hover:border-primary/40"
                    >
                      <Eye className="h-3 w-3" /> Preview
                    </button>
                  </div>

                  {/* Live Scaled A4 Miniature Preview */}
                  <div
                    className="relative rounded-2xl border border-border bg-slate-100 overflow-hidden mb-4 cursor-pointer"
                    style={{ height: '300px' }}
                    onClick={() => setPreviewTemplate(t)}
                  >
                    <div
                      className="pointer-events-none select-none origin-top-left"
                      style={{
                        transform: 'scale(0.36)',
                        width: '210mm',
                      }}
                    >
                      <ResumePrintable
                        data={SAMPLE_RESUME_DATA}
                        templateId={t.id}
                        showPageBreaks={false}
                        elementId={`template-thumb-${t.id}`}
                      />
                    </div>

                    {isLocked && (
                      <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-center justify-between text-white">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                          <Lock className="h-3.5 w-3.5 text-amber-400" /> Pro Plan Required
                        </span>
                        <span className="text-[10px] text-white/80">Click to preview</span>
                      </div>
                    )}
                  </div>

                  {/* Metadata */}
                  <div className="flex-1 flex flex-col justify-between">
                    <div>
                      <h2 className="text-base font-black text-foreground group-hover:text-primary transition-colors">
                        {t.label}
                      </h2>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                        {t.tagline || sample.tagline}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleUseTemplate(t.id, t.premium)}
                      className={`mt-5 flex w-full items-center justify-center gap-2 rounded-2xl py-3 px-4 text-xs font-black uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                        isLocked
                          ? 'bg-primary/10 border border-primary/20 text-primary hover:bg-primary/20'
                          : 'bg-foreground text-background hover:bg-primary hover:text-primary-foreground hover:shadow-lg hover:shadow-primary/20'
                      }`}
                    >
                      {isLocked ? (
                        <>
                          <Zap className="h-3.5 w-3.5" /> Unlock with Premium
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
      {previewTemplate && (
        <div
          className="fixed inset-0 z-[2600] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`${previewTemplate.label} Preview`}
        >
          <div className="w-full max-w-4xl max-h-[90vh] rounded-3xl border border-border bg-card shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <div>
                <h2 className="text-lg font-black text-foreground">{previewTemplate.label}</h2>
                <p className="text-xs text-muted">{previewTemplate.tagline}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const tpl = previewTemplate;
                    setPreviewTemplate(null);
                    handleUseTemplate(tpl.id, tpl.premium);
                  }}
                  className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110"
                >
                  {previewTemplate.premium && !isPremium ? 'Upgrade to Use' : 'Use This Template'}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTemplate(null)}
                  aria-label="Close preview"
                  className="p-2 rounded-xl text-muted hover:text-foreground hover:bg-surface-elevated"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto bg-surface-elevated p-6 flex justify-center">
              <div className="origin-top scale-[0.72] sm:scale-[0.85]">
                <ResumePrintable
                  data={SAMPLE_RESUME_DATA}
                  templateId={previewTemplate.id}
                  showPageBreaks={false}
                  elementId={`template-modal-${previewTemplate.id}`}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
