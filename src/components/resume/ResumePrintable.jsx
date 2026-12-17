import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { normalizeResumePayload } from '../../lib/resume/schemaV2.js';
import {
  FONT_FAMILIES,
  MM_TO_PX,
  getDensityPreset,
  getPageDimensions,
} from '../../lib/resumeConfig.js';
import {
  SIDEBAR_SECTION_KEYS,
  getTemplatePreset,
} from '../../lib/resume/templatePresets.js';
import { isSafeImageSrc } from '../../lib/validators.js';

function SectionBlock({ title, accent, border, children, isAts = false, centered = false, gapPx = 14 }) {
  if (!children) return null;
  return (
    <section
      className="resume-section"
      style={{
        marginBottom: `${gapPx}px`,
        breakInside: 'avoid',
        pageBreakInside: 'avoid',
      }}
    >
      <h2
        className={`text-[11px] font-bold uppercase tracking-[0.14em] pb-1 mb-2 ${centered ? 'text-center' : ''}`}
        style={{
          color: accent,
          borderBottom: isAts ? '1.5px solid #1e293b' : `1.5px solid ${border}`,
        }}
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

function ContactRow({ basics, darkHeader, accent, centered = false }) {
  const customLinks = (basics.links || [])
    .map((l) => (l.label && l.url ? `${l.label}: ${l.url}` : l.url || l.label))
    .filter(Boolean);

  const items = [
    basics.email,
    basics.phone,
    basics.location,
    basics.linkedin,
    basics.github,
    basics.website,
    ...customLinks,
  ].filter(Boolean);

  if (items.length === 0) {
    return (
      <p className={`print:hidden text-[11px] opacity-65 italic ${centered ? 'text-center' : ''}`}>
        Add your email, phone, location, or profile links in Basics
      </p>
    );
  }

  return (
    <div
      className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] ${centered ? 'justify-center' : ''}`}
      style={{ color: darkHeader ? 'rgba(255,255,255,0.88)' : '#475569' }}
    >
      {items.map((item, idx) => (
        <span key={`${item}-${idx}`} className="inline-flex items-center gap-2">
          {idx > 0 && <span style={{ color: darkHeader ? accent : '#94a3b8' }}>•</span>}
          <span className="break-all">{item}</span>
        </span>
      ))}
    </div>
  );
}

function ExperienceList({ items, itemGapPx = 9 }) {
  if (!items || items.length === 0) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: `${itemGapPx}px` }}>
      {items.map((exp) => {
        const dateRange = [exp.startDate, exp.current ? 'Present' : exp.endDate].filter(Boolean).join(' – ');
        const metaParts = [dateRange, exp.location, exp.employmentType].filter(Boolean);
        return (
          <div key={exp.id} className="resume-item">
            <div className="flex items-baseline justify-between gap-2 flex-wrap">
              <div className="font-bold text-[12.5px] text-slate-900">
                {exp.role || 'Role'}
                {exp.company ? <span className="font-semibold text-slate-700"> — {exp.company}</span> : null}
              </div>
              {metaParts.length > 0 && (
                <div className="text-[11px] text-slate-500 font-medium">{metaParts.join(' • ')}</div>
              )}
            </div>
            {exp.summary ? (
              <p className="text-[11.5px] text-slate-700 mt-1 leading-relaxed whitespace-pre-wrap">{exp.summary}</p>
            ) : null}
            {(exp.bullets?.filter(Boolean).length > 0 || exp.achievements?.filter(Boolean).length > 0) && (
              <ul className="list-disc pl-4 mt-1 space-y-0.5 text-[11.5px] text-slate-700 leading-relaxed">
                {[...(exp.bullets || []), ...(exp.achievements || [])].filter(Boolean).map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

function EducationList({ items, itemGapPx = 8 }) {
  if (!items || items.length === 0) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: `${itemGapPx}px` }}>
      {items.map((edu) => (
        <div key={edu.id} className="resume-item">
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <div className="font-bold text-[12px] text-slate-900">
              {edu.degree || 'Degree'}
              {edu.fieldOfStudy ? `, ${edu.fieldOfStudy}` : ''}
            </div>
            <div className="text-[11px] text-slate-500 font-medium">
              {[edu.startDate, edu.endDate].filter(Boolean).join(' – ')}
            </div>
          </div>
          {(edu.institution || edu.location || edu.gradeValue) && (
            <div className="text-[11.5px] text-slate-700">
              {edu.institution}
              {edu.location ? `, ${edu.location}` : ''}
              {edu.gradeValue ? ` • ${edu.gradeType || 'Score'}: ${edu.gradeValue}` : ''}
            </div>
          )}
          {edu.coursework ? (
            <div className="text-[11px] text-slate-600 mt-0.5">Coursework: {edu.coursework}</div>
          ) : null}
          {edu.highlights?.filter(Boolean).length > 0 && (
            <ul className="list-disc pl-4 mt-0.5 space-y-0.5 text-[11px] text-slate-700">
              {edu.highlights.filter(Boolean).map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

function ProjectsList({ items, itemGapPx = 8 }) {
  if (!items || items.length === 0) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: `${itemGapPx}px` }}>
      {items.map((proj) => {
        const dates = [proj.startDate, proj.endDate].filter(Boolean).join(' – ');
        const links = [proj.url, proj.repoUrl].filter(Boolean).join(' • ');
        return (
          <div key={proj.id} className="resume-item">
            <div className="flex items-baseline justify-between gap-2 flex-wrap">
              <div className="font-bold text-[12px] text-slate-900">
                {proj.name || 'Project'}
                {proj.role ? <span className="font-normal text-slate-600"> ({proj.role})</span> : null}
              </div>
              {(dates || links) && (
                <div className="text-[10.5px] text-slate-500 break-all">
                  {[dates, links].filter(Boolean).join(' • ')}
                </div>
              )}
            </div>
            {proj.techStack?.length > 0 && (
              <div className="text-[10.5px] text-slate-600 font-medium mt-0.5">
                Tech: {proj.techStack.join(', ')}
              </div>
            )}
            {proj.description && (
              <p className="text-[11.5px] text-slate-700 mt-0.5 leading-relaxed whitespace-pre-wrap">{proj.description}</p>
            )}
            {proj.bullets?.filter(Boolean).length > 0 && (
              <ul className="list-disc pl-4 mt-1 space-y-0.5 text-[11.5px] text-slate-700">
                {proj.bullets.filter(Boolean).map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

function SkillsList({ groups, compact = false, asChips = false, accent = '#1e3a8a', border = '#cbd5e1' }) {
  const nonEmpty = (groups || []).filter((g) => g.items && g.items.length > 0);
  if (nonEmpty.length === 0) return null;

  if (asChips) {
    return (
      <div className={compact ? 'space-y-2.5' : 'space-y-2'}>
        {nonEmpty.map((group) => (
          <div key={group.id}>
            <div className="text-[11px] font-bold text-slate-900 mb-1">{group.category}</div>
            <div className="flex flex-wrap gap-1">
              {group.items.map((item, idx) => (
                <span
                  key={`${group.id}-${idx}`}
                  className="inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: `${accent}14`,
                    color: '#1e293b',
                    border: `1px solid ${border}`,
                  }}
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={compact ? 'space-y-2' : 'space-y-1.5'}>
      {nonEmpty.map((group) => (
        <div key={group.id} className="text-[11.5px] text-slate-700 leading-relaxed">
          <span className="font-bold text-slate-900">{group.category}: </span>
          <span>{group.items.join(', ')}</span>
        </div>
      ))}
    </div>
  );
}

function CustomSectionContent({ section, accent, border }) {
  const items = (section.items || []).filter(
    (it) => it.title || it.subtitle || it.date || it.description || (it.bullets && it.bullets.some(Boolean))
  );
  if (items.length === 0) return null;

  if (section.layout === 'tags') {
    return (
      <div className="flex flex-wrap gap-1.5">
        {items.map((it) => (
          <span
            key={it.id}
            className="inline-block rounded px-2 py-0.5 text-[10.5px] font-semibold text-slate-800"
            style={{ backgroundColor: `${accent}14`, border: `1px solid ${border}` }}
          >
            {it.title || it.description}
            {it.subtitle ? ` (${it.subtitle})` : ''}
          </span>
        ))}
      </div>
    );
  }

  if (section.layout === 'list') {
    return (
      <ul className="list-disc pl-4 space-y-1 text-[11.5px] text-slate-700">
        {items.map((it) => (
          <li key={it.id}>
            {it.title ? <span className="font-semibold text-slate-900">{it.title}</span> : null}
            {it.subtitle ? <span className="text-slate-600"> — {it.subtitle}</span> : null}
            {it.date ? <span className="text-slate-500"> ({it.date})</span> : null}
            {it.description ? <span>{it.title || it.subtitle ? `: ${it.description}` : it.description}</span> : null}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="space-y-2">
      {items.map((it) => (
        <div key={it.id} className="resume-item">
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <div className="font-bold text-[12px] text-slate-900">
              {it.title || it.subtitle || 'Item'}
              {it.title && it.subtitle ? <span className="font-normal text-slate-600"> — {it.subtitle}</span> : null}
            </div>
            {it.date ? <div className="text-[11px] text-slate-500 font-medium">{it.date}</div> : null}
          </div>
          {it.description ? (
            <p className="text-[11.5px] text-slate-700 mt-0.5 leading-relaxed whitespace-pre-wrap">{it.description}</p>
          ) : null}
          {it.bullets?.filter(Boolean).length > 0 && (
            <ul className="list-disc pl-4 mt-1 space-y-0.5 text-[11.5px] text-slate-700">
              {it.bullets.filter(Boolean).map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

function ResumePrintable({
  data,
  templateId,
  showPageBreaks = true,
  onPageCountChange,
  elementId = 'resume-preview-print',
}) {
  const normalized = useMemo(
    () => normalizeResumePayload(data, templateId || 'ats'),
    [data, templateId]
  );

  const design = normalized.meta?.design || {};
  const activeTemplateId = templateId || design.templateId || 'ats';
  const preset = getTemplatePreset(activeTemplateId);
  const pageDims = getPageDimensions(design.pageSize || 'A4');
  const density = getDensityPreset(design.density || 'normal');
  const fontSpec = FONT_FAMILIES[design.fontFamily] || FONT_FAMILIES[preset.defaultFont] || FONT_FAMILIES.inter;

  const accent =
    design.accentColor && activeTemplateId !== 'ats' && activeTemplateId !== 'minimal'
      ? design.accentColor
      : preset.accent;
  const fontSizePt = Number(design.fontSizePt) || 10.5;
  const lineHeight = Number(design.lineHeight) || 1.45;
  const hidden = new Set(normalized.meta?.hiddenSections || []);
  const basics = normalized.basics;

  const isSingleColumn =
    preset.layout === 'single-ats' ||
    preset.layout === 'single-minimal' ||
    preset.layout === 'single-executive';
  const isLeftSidebar = preset.layout === 'two-column-left';
  const isDarkHeader = preset.layout !== 'single-ats' && preset.layout !== 'single-minimal';
  const isAtsHeader = preset.layout === 'single-ats';

  const sheetRef = useRef(null);
  const [pageCount, setPageCount] = useState(1);

  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    const pageHeightPx = pageDims.heightMm * MM_TO_PX;
    const updatePages = () => {
      const next = Math.max(1, Math.ceil((el.scrollHeight - 4) / pageHeightPx));
      setPageCount(next);
      onPageCountChange?.(next);
    };
    updatePages();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updatePages);
    ro.observe(el);
    return () => ro.disconnect();
  }, [pageDims.heightMm, normalized, activeTemplateId, onPageCountChange]);

  const customById = useMemo(() => {
    const map = new Map();
    for (const sec of normalized.customSections || []) {
      map.set(`custom:${sec.id}`, sec);
    }
    return map;
  }, [normalized.customSections]);

  const renderSection = (key) => {
    if (hidden.has(key)) return null;

    if (key.startsWith('custom:')) {
      const sec = customById.get(key);
      if (!sec) return null;
      const content = <CustomSectionContent section={sec} accent={accent} border={preset.border} />;
      const hasContent = (sec.items || []).some(
        (it) => it.title || it.subtitle || it.date || it.description || (it.bullets && it.bullets.some(Boolean))
      );
      if (!hasContent) return null;
      return (
        <SectionBlock
          key={key}
          title={sec.title || 'Additional'}
          accent={accent}
          border={preset.border}
          isAts={isAtsHeader}
          gapPx={density.sectionGapPx}
        >
          {content}
        </SectionBlock>
      );
    }

    switch (key) {
      case 'summary':
        return normalized.summary?.content ? (
          <SectionBlock
            key="summary"
            title="Professional Summary"
            accent={accent}
            border={preset.border}
            isAts={isAtsHeader}
            gapPx={density.sectionGapPx}
          >
            <p className="text-[11.5px] text-slate-700 leading-relaxed whitespace-pre-wrap">
              {normalized.summary.content}
            </p>
          </SectionBlock>
        ) : null;
      case 'experience':
        return normalized.experience?.length > 0 ? (
          <SectionBlock
            key="experience"
            title="Work Experience"
            accent={accent}
            border={preset.border}
            isAts={isAtsHeader}
            gapPx={density.sectionGapPx}
          >
            <ExperienceList items={normalized.experience} itemGapPx={density.itemGapPx} />
          </SectionBlock>
        ) : null;
      case 'projects':
        return normalized.projects?.length > 0 ? (
          <SectionBlock
            key="projects"
            title="Projects"
            accent={accent}
            border={preset.border}
            isAts={isAtsHeader}
            gapPx={density.sectionGapPx}
          >
            <ProjectsList items={normalized.projects} itemGapPx={density.itemGapPx} />
          </SectionBlock>
        ) : null;
      case 'education':
        return normalized.education?.length > 0 ? (
          <SectionBlock
            key="education"
            title="Education"
            accent={accent}
            border={preset.border}
            isAts={isAtsHeader}
            gapPx={density.sectionGapPx}
          >
            <EducationList items={normalized.education} itemGapPx={density.itemGapPx} />
          </SectionBlock>
        ) : null;
      case 'skills':
        return normalized.skills?.some((g) => g.items?.length > 0) ? (
          <SectionBlock
            key="skills"
            title="Skills"
            accent={accent}
            border={preset.border}
            isAts={isAtsHeader}
            gapPx={density.sectionGapPx}
          >
            <SkillsList
              groups={normalized.skills}
              compact={!isSingleColumn}
              asChips={Boolean(preset.skillChips)}
              accent={accent}
              border={preset.border}
            />
          </SectionBlock>
        ) : null;
      case 'certifications':
        return normalized.certifications?.length > 0 ? (
          <SectionBlock
            key="certifications"
            title="Certifications"
            accent={accent}
            border={preset.border}
            isAts={isAtsHeader}
            gapPx={density.sectionGapPx}
          >
            <ul className="list-disc pl-4 space-y-1 text-[11.5px] text-slate-700">
              {normalized.certifications.map((c) => (
                <li key={c.id}>
                  <span className="font-semibold text-slate-900">{c.name}</span>
                  {c.issuer ? ` — ${c.issuer}` : ''}
                  {c.issueDate ? ` (${c.issueDate}${c.expiryDate ? ` – ${c.expiryDate}` : ''})` : ''}
                  {c.credentialId ? ` • ID: ${c.credentialId}` : ''}
                  {c.credentialUrl ? <span className="text-[10.5px] text-slate-500 break-all"> • {c.credentialUrl}</span> : null}
                </li>
              ))}
            </ul>
          </SectionBlock>
        ) : null;
      case 'achievements':
        return normalized.achievements?.length > 0 ? (
          <SectionBlock
            key="achievements"
            title="Achievements"
            accent={accent}
            border={preset.border}
            isAts={isAtsHeader}
            gapPx={density.sectionGapPx}
          >
            <ul className="list-disc pl-4 space-y-1 text-[11.5px] text-slate-700">
              {normalized.achievements.map((a) => (
                <li key={a.id}>
                  <span className="font-semibold text-slate-900">{a.title}</span>
                  {a.issuer ? ` (${a.issuer})` : ''}
                  {a.date ? ` • ${a.date}` : ''}
                  {a.description ? ` — ${a.description}` : ''}
                </li>
              ))}
            </ul>
          </SectionBlock>
        ) : null;
      case 'languages':
        return normalized.languages?.length > 0 ? (
          <SectionBlock
            key="languages"
            title="Languages"
            accent={accent}
            border={preset.border}
            isAts={isAtsHeader}
            gapPx={density.sectionGapPx}
          >
            <p className="text-[11.5px] text-slate-700">
              {normalized.languages.map((l) => (l.proficiency ? `${l.language} (${l.proficiency})` : l.language)).join(' • ')}
            </p>
          </SectionBlock>
        ) : null;
      default:
        return null;
    }
  };

  // Ensure every custom section appears even if not yet placed in sectionOrder
  const baseOrder = normalized.meta?.sectionOrder || [];
  const unlistedCustomKeys = (normalized.customSections || [])
    .map((sec) => `custom:${sec.id}`)
    .filter((k) => !baseOrder.includes(k));
  const fullOrder = [...baseOrder, ...unlistedCustomKeys];

  const mainOrder = isSingleColumn
    ? fullOrder
    : fullOrder.filter((k) => !SIDEBAR_SECTION_KEYS.has(k));
  const sideOrder = isSingleColumn
    ? []
    : fullOrder.filter((k) => SIDEBAR_SECTION_KEYS.has(k));

  return (
    <div
      id={elementId}
      ref={sheetRef}
      className="resume-page relative bg-white text-slate-900 shadow-2xl mx-auto"
      style={{
        width: `${pageDims.widthMm}mm`,
        minHeight: `${pageCount * pageDims.heightMm}mm`,
        fontFamily: fontSpec.css,
        fontSize: `${fontSizePt}pt`,
        lineHeight,
        boxSizing: 'border-box',
      }}
    >
      {/* Visual Multi-Page Break Guides (screen only, hidden on print) */}
      {showPageBreaks &&
        pageCount > 1 &&
        Array.from({ length: pageCount - 1 }, (_, i) => (
          <div
            key={`pb-${i}`}
            className="print:hidden pointer-events-none absolute left-0 right-0 z-20 flex items-center"
            style={{ top: `${(i + 1) * pageDims.heightMm}mm` }}
            aria-hidden="true"
          >
            <div className="w-full border-t-2 border-dashed border-amber-500/60" />
            <span className="absolute right-2 -top-3 rounded-full bg-amber-500 px-2 py-0.5 text-[9px] font-bold text-slate-950 shadow">
              Page {i + 2}
            </span>
          </div>
        ))}

      {/* Header */}
      <header
        style={{
          background: preset.headerBg,
          color: preset.headerText,
          padding:
            isAtsHeader || preset.layout === 'single-minimal'
              ? `${density.headerPadTopMm}mm ${density.marginMm}mm ${density.headerPadBottomMm - 2}mm ${density.marginMm}mm`
              : `${density.headerPadTopMm}mm ${density.marginMm}mm ${density.headerPadBottomMm}mm ${density.marginMm}mm`,
          borderBottom:
            isAtsHeader
              ? `2px solid ${accent}`
              : preset.layout === 'single-minimal'
              ? `1px solid ${preset.border}`
              : preset.id === 'executive'
              ? `3px solid ${accent}`
              : 'none',
        }}
      >
        <div className={`flex items-center gap-5 ${preset.centeredHeader ? 'flex-col text-center' : ''}`}>
          {basics.showPhoto && isSafeImageSrc(basics.photoUrl) && !isAtsHeader ? (
            <img
              src={basics.photoUrl}
              alt={basics.fullName || 'Profile'}
              className="w-20 h-20 rounded-xl object-cover border-2 border-white/25 shrink-0"
            />
          ) : null}
          <div className="min-w-0 flex-1">
            {basics.fullName ? (
              <h1 className="text-2xl font-extrabold tracking-tight leading-tight">
                {basics.fullName}
              </h1>
            ) : (
              <h1 className="print:hidden text-2xl font-extrabold tracking-tight leading-tight opacity-60 italic">
                Untitled Resume
              </h1>
            )}
            {basics.headline ? (
              <div
                className="text-xs font-semibold mt-0.5"
                style={{ color: isDarkHeader ? accent : '#334155' }}
              >
                {basics.headline}
              </div>
            ) : null}
            <div className="mt-2">
              <ContactRow
                basics={basics}
                darkHeader={isDarkHeader}
                accent={accent}
                centered={Boolean(preset.centeredHeader)}
              />
            </div>
          </div>
        </div>
      </header>

      {/* Body */}
      <div
        style={{
          padding: `${density.bodyPadTopMm}mm ${density.marginMm}mm ${density.bodyPadBottomMm}mm ${density.marginMm}mm`,
        }}
      >
        {isSingleColumn ? (
          <div>{mainOrder.map((key) => renderSection(key))}</div>
        ) : isLeftSidebar ? (
          <div className="grid gap-5" style={{ gridTemplateColumns: '33% 64%' }}>
            <aside
              className="p-3 rounded-lg"
              style={{
                backgroundColor: preset.sidebarBg,
                borderRight: `2px solid ${accent}`,
              }}
            >
              {sideOrder.map((key) => renderSection(key))}
            </aside>
            <div>{mainOrder.map((key) => renderSection(key))}</div>
          </div>
        ) : (
          <div className="grid gap-5" style={{ gridTemplateColumns: '64% 33%' }}>
            <div>{mainOrder.map((key) => renderSection(key))}</div>
            <aside
              className="p-3 rounded-lg"
              style={{
                backgroundColor: preset.sidebarBg,
                borderLeft: `1.5px solid ${preset.border}`,
              }}
            >
              {sideOrder.map((key) => renderSection(key))}
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(ResumePrintable);
