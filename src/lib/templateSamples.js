import { TEMPLATE_PRESETS } from './resume/templatePresets.js';

export const SAMPLE_RESUME_DATA = {
  schemaVersion: 2,
  basics: {
    fullName: 'Priya Nair',
    headline: 'Senior Full-Stack Software Engineer',
    email: 'priya.nair@example.com',
    phone: '+91 98765 43210',
    location: 'Bengaluru, India',
    website: 'https://priyanair.dev',
    linkedin: 'linkedin.com/in/priyanair',
    github: 'github.com/priyanair',
    links: [],
    photoUrl: '',
    showPhoto: false,
  },
  summary: {
    content:
      'Product-focused software engineer with 6+ years of experience architecting high-throughput web applications, distributed APIs, and design systems. Led platform modernization initiatives that reduced p95 latency by 42% and scaled checkout reliability to 99.98%.',
  },
  experience: [
    {
      id: 'exp-sample-1',
      role: 'Senior Software Engineer',
      company: 'FinScale Technologies',
      location: 'Bengaluru',
      employmentType: 'Full-time',
      startDate: 'Jan 2023',
      endDate: '',
      current: true,
      summary: '',
      bullets: [
        'Architected event-driven payment orchestration microservices handling 60k+ RPM with 99.98% uptime.',
        'Reduced dashboard bundle size by 38% and improved Core Web Vitals LCP from 2.8s to 1.2s.',
        'Mentored 5 engineers through bi-weekly design reviews and automated integration test pipelines.',
      ],
    },
    {
      id: 'exp-sample-2',
      role: 'Software Engineer',
      company: 'CloudPulse Systems',
      location: 'Hyderabad',
      employmentType: 'Full-time',
      startDate: 'Jun 2020',
      endDate: 'Dec 2022',
      current: false,
      summary: '',
      bullets: [
        'Built real-time analytics workspace in React, TypeScript, and PostgreSQL for 120+ enterprise tenants.',
        'Cut query execution time by 55% via composite indexing and Redis read-through caching.',
      ],
    },
  ],
  education: [
    {
      id: 'edu-sample-1',
      degree: 'B.Tech in Computer Science',
      fieldOfStudy: 'Distributed Systems',
      institution: 'National Institute of Technology',
      location: 'Surathkal',
      startDate: '2016',
      endDate: '2020',
      gradeType: 'CGPA',
      gradeValue: '8.9 / 10',
      coursework: 'Algorithms, Operating Systems, Database Internals',
      highlights: [],
    },
  ],
  projects: [
    {
      id: 'proj-sample-1',
      name: 'PulseTrace APM',
      role: 'Creator',
      url: 'https://pulsetrace.dev',
      repoUrl: '',
      startDate: '2024',
      endDate: 'Present',
      techStack: ['TypeScript', 'Node.js', 'PostgreSQL', 'OpenTelemetry'],
      description: 'Open-source distributed tracing collector with sub-second flamegraph search.',
      bullets: ['Adopted by 1,400+ developers with 900+ GitHub stars.'],
    },
  ],
  skills: [
    { id: 'technical', category: 'Languages & Frameworks', items: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'GraphQL'] },
    { id: 'tools', category: 'Cloud & DevOps', items: ['AWS', 'Docker', 'Kubernetes', 'Redis', 'CI/CD'] },
    { id: 'soft', category: 'Leadership', items: ['System Design', 'Mentoring', 'Agile Delivery'] },
  ],
  certifications: [
    {
      id: 'cert-sample-1',
      name: 'AWS Certified Solutions Architect',
      issuer: 'Amazon Web Services',
      issueDate: '2024',
      expiryDate: '',
      credentialUrl: '',
    },
  ],
  achievements: [
    {
      id: 'ach-sample-1',
      title: 'Engineering Excellence Award',
      issuer: 'FinScale Technologies',
      date: '2024',
      description: 'Awarded for zero-downtime ledger migration across 4M accounts.',
    },
  ],
  languages: [
    { id: 'lang-sample-1', language: 'English', proficiency: 'Fluent' },
    { id: 'lang-sample-2', language: 'Hindi', proficiency: 'Native' },
  ],
  customSections: [],
  meta: {
    sectionOrder: [
      'summary',
      'experience',
      'projects',
      'education',
      'skills',
      'certifications',
      'achievements',
      'languages',
    ],
    hiddenSections: [],
    design: {
      templateId: 'ats',
      accentColor: '#1e3a8a',
      fontFamily: 'inter',
      fontSizePt: 10,
      lineHeight: 1.4,
      pageSize: 'A4',
      density: 'normal',
    },
  },
};

export const TEMPLATE_SAMPLES = {
  ats: {
    id: 'ats',
    label: 'Basic ATS Template',
    tagline: 'Clean single-column layout optimized for ATS parsers',
    category: 'free',
    accent: TEMPLATE_PRESETS.ats.accent,
    headerBg: TEMPLATE_PRESETS.ats.headerBg,
    premium: false,
  },
  corporate: {
    id: 'corporate',
    label: 'Professional Template',
    tagline: 'Classic dark executive header with gold accents',
    category: 'free',
    accent: TEMPLATE_PRESETS.corporate.accent,
    headerBg: TEMPLATE_PRESETS.corporate.headerBg,
    premium: false,
  },
  minimal: {
    id: 'minimal',
    label: 'Minimal Template',
    tagline: 'Ultra-clean centered typography, print-ready',
    category: 'free',
    accent: TEMPLATE_PRESETS.minimal.accent,
    headerBg: TEMPLATE_PRESETS.minimal.headerBg,
    premium: false,
  },
  modern: {
    id: 'modern',
    label: 'Modern Gradient Template',
    tagline: 'Two-column modern ATS layout with right sidebar',
    category: 'premium',
    accent: TEMPLATE_PRESETS.modern.accent,
    headerBg: TEMPLATE_PRESETS.modern.headerBg,
    premium: true,
  },
  royal: {
    id: 'royal',
    label: 'Royal Template',
    tagline: 'Executive obsidian & gold luxury layout',
    category: 'premium',
    accent: TEMPLATE_PRESETS.royal.accent,
    headerBg: TEMPLATE_PRESETS.royal.headerBg,
    premium: true,
  },
  luxury: {
    id: 'luxury',
    label: 'Luxury Template',
    tagline: 'Indigo executive theme with left accent sidebar',
    category: 'premium',
    accent: TEMPLATE_PRESETS.luxury.accent,
    headerBg: TEMPLATE_PRESETS.luxury.headerBg,
    premium: true,
  },
  creative: {
    id: 'creative',
    label: 'Creative Portfolio Template',
    tagline: 'Warm amber left-sidebar layout with skill tags',
    category: 'premium',
    accent: TEMPLATE_PRESETS.creative.accent,
    headerBg: TEMPLATE_PRESETS.creative.headerBg,
    premium: true,
  },
  executive: {
    id: 'executive',
    label: 'Executive Template',
    tagline: 'Senior leadership single-column executive presence',
    category: 'premium',
    accent: TEMPLATE_PRESETS.executive.accent,
    headerBg: TEMPLATE_PRESETS.executive.headerBg,
    premium: true,
  },
  sleek: {
    id: 'sleek',
    label: 'Premium ATS Collection',
    tagline: 'Sleek midnight two-column ATS design',
    category: 'premium',
    accent: TEMPLATE_PRESETS.sleek.accent,
    headerBg: TEMPLATE_PRESETS.sleek.headerBg,
    premium: true,
  },
};

export const FREE_TEMPLATES = Object.values(TEMPLATE_SAMPLES).filter((t) => !t.premium);
export const PREMIUM_TEMPLATES = Object.values(TEMPLATE_SAMPLES).filter((t) => t.premium);

export function canAccessTemplate(templateId, isPremiumUser) {
  const normalized = templateId === 'classic' ? 'corporate' : templateId;
  const template = TEMPLATE_SAMPLES[normalized];
  if (!template) return false;
  if (!template.premium) return true;
  return Boolean(isPremiumUser);
}

export const TEMPLATE_LIST = Object.entries(TEMPLATE_SAMPLES).map(([id, sample]) => ({
  id,
  label: sample.label || id.charAt(0).toUpperCase() + id.slice(1),
  tagline: sample.tagline || '',
  category: sample.category || (sample.premium ? 'premium' : 'free'),
  accent: sample.accent || '#c5a045',
  premium: Boolean(sample.premium),
}));
