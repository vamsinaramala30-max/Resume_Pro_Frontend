import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_ROOT = path.resolve(__dirname, '..');

function withDomStubs() {
  const prevWindow = globalThis.window;
  const prevStorage = globalThis.localStorage;
  const storageMap = new Map();

  globalThis.localStorage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: (k) => storageMap.delete(k),
    clear: () => storageMap.clear(),
  };

  if (!globalThis.window) {
    globalThis.window = {
      location: { pathname: '/skills', search: '', origin: 'http://localhost:5173' },
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => true,
      requestAnimationFrame: (cb) => cb(),
    };
  }
  if (!globalThis.CustomEvent) {
    globalThis.CustomEvent = class CustomEvent {
      constructor(type, detail = {}) {
        this.type = type;
        this.detail = detail.detail;
      }
    };
  }

  return () => {
    globalThis.localStorage = prevStorage;
    globalThis.window = prevWindow;
  };
}

test('App routes and resume-creation gate integrations are wired across pages', () => {
  const appSource = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/App.jsx'), 'utf8');
  assert.ok(appSource.includes("path=\"/skills/onboarding\""));
  assert.ok(appSource.includes("path=\"/skills/assess/:skillId\""));
  assert.ok(appSource.includes("path=\"/skills/attempt/:attemptId\""));
  assert.ok(appSource.includes("path=\"/skills/results/:attemptId\""));
  assert.ok(appSource.includes('apiGetAssessmentGate'));

  for (const rel of [
    'src/pages/MyResumes.jsx',
    'src/pages/WorkspaceBuilder.jsx',
    'src/pages/career/CareerDashboard.jsx',
    'src/pages/career/CareerProfile.jsx',
  ]) {
    const src = fs.readFileSync(path.join(FRONTEND_ROOT, rel), 'utf8');
    assert.ok(src.includes('apiGetAssessmentGate'), `${rel} must query apiGetAssessmentGate`);
    assert.ok(src.includes('.gate'), `${rel} must unwrap { ok, gate } response cleanly`);
  }

  assert.ok(appSource.includes('/skills/attempt/'));
  assert.ok(appSource.includes('/skills/assess/'));
  assert.ok(appSource.includes('!isExamRoute'));

  const onboardingSrc = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/pages/assessments/CareerOnboarding.jsx'), 'utf8');
  assert.ok(onboardingSrc.includes('apiSkipCareerOnboarding'));
  assert.ok(onboardingSrc.includes('Skip for now'));

  const builderSrc = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/pages/WorkspaceBuilder.jsx'), 'utf8');
  assert.ok(builderSrc.includes('SKILL_ASSESSMENT_REQUIRED'));
  assert.ok(builderSrc.includes('AssessmentGateNotice'));
});

test('AssessmentGateNotice, AssessmentCharts, QuestionRenderer, and Assessment pages SSR cleanly', async () => {
  const restoreDom = withDomStubs();
  const vite = await createServer({
    root: FRONTEND_ROOT,
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const [
      { default: AssessmentGateNotice },
      chartsMod,
      { default: QuestionRenderer },
      authMod,
      { default: CareerOnboarding },
      { default: AssessmentRunner },
      { default: AssessmentReport },
      { default: Skills },
    ] = await Promise.all([
      vite.ssrLoadModule('/src/components/assessments/AssessmentGateNotice.jsx'),
      vite.ssrLoadModule('/src/components/assessments/AssessmentCharts.jsx'),
      vite.ssrLoadModule('/src/components/assessments/QuestionRenderer.jsx'),
      vite.ssrLoadModule('/src/lib/authStore.js'),
      vite.ssrLoadModule('/src/pages/assessments/CareerOnboarding.jsx'),
      vite.ssrLoadModule('/src/pages/assessments/AssessmentRunner.jsx'),
      vite.ssrLoadModule('/src/pages/assessments/AssessmentReport.jsx'),
      vite.ssrLoadModule('/src/pages/Skills.jsx'),
    ]);

    const { setAuthSession } = authMod;
    setAuthSession({
      token: 'test-jwt-token',
      user: { id: 'u-test-1', name: 'Test Candidate', email: 'test@example.com', role: 'user' },
    });

    const {
      SkillScoresChart,
      DifficultyPerformanceChart,
      TopicMasteryChart,
      ScoreHistoryTrendChart,
    } = chartsMod;

    // 1. Unlocked gate renders nothing
    const unlockedHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(AssessmentGateNotice, { gate: { unlocked: true }, variant: 'blocking' })
      )
    );
    assert.equal(unlockedHtml, '');

    // 2. Locked gate renders actionable onboarding/assessment prompt
    const blockedHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(AssessmentGateNotice, {
          gate: {
            unlocked: false,
            onboardingCompleted: true,
            requiredTotal: 2,
            requiredCompleted: 1,
            pendingSkills: [{ skillId: 'sk-1', skillName: 'Python', status: 'pending' }],
            failedSkills: [],
            message: 'Complete Python assessment to unlock your first resume.',
          },
          variant: 'blocking',
        })
      )
    );
    assert.ok(blockedHtml.includes('Complete Your Required Skill Assessment'));
    assert.ok(blockedHtml.includes('Python'));
    assert.ok(blockedHtml.includes('1 / 2 completed'));

    // 3. Empty charts never render fabricated percentages
    const emptyChartHtml = renderToStaticMarkup(React.createElement(SkillScoresChart, { items: [] }));
    assert.ok(emptyChartHtml.includes('Complete at least one skill assessment'));

    // 4. Populated charts render accessible progressbars & multi-point SVG trend
    const populatedChartsHtml = renderToStaticMarkup(
      React.createElement(
        'div',
        null,
        React.createElement(SkillScoresChart, {
          items: [{ skillId: 's1', skillName: 'SQL', bestScorePercent: 88, proficiencyLevel: 'Advanced' }],
        }),
        React.createElement(DifficultyPerformanceChart, {
          items: [{ difficulty: 'intermediate', scorePercent: 75, correctCount: 3, totalQuestions: 4 }],
        }),
        React.createElement(TopicMasteryChart, {
          items: [{ skillId: 's1', skillName: 'SQL', topicSlug: 'indexes', topicName: 'Indexes', scorePercent: 80 }],
        }),
        React.createElement(ScoreHistoryTrendChart, {
          items: [
            { resultId: 'r1', skillName: 'SQL', scorePercent: 45, createdAt: '2026-01-01T00:00:00Z' },
            { resultId: 'r2', skillName: 'SQL', scorePercent: 88, createdAt: '2026-01-02T00:00:00Z' },
          ],
        })
      )
    );
    assert.ok(populatedChartsHtml.includes('SQL'));
    assert.ok(populatedChartsHtml.includes('Advanced'));
    assert.ok(populatedChartsHtml.includes('88%'));
    assert.ok(populatedChartsHtml.includes('<svg'));

    // 5. QuestionRenderer renders coding & objective formats safely with metadata
    const qCodingHtml = renderToStaticMarkup(
      React.createElement(QuestionRenderer, {
        question: {
          questionId: 'q-1',
          difficulty: 'intermediate',
          questionType: 'coding',
          topicName: 'Data Structures',
          prompt: 'Write a function to deduplicate sorted items.',
          codeSnippet: 'def dedup(nums):\n  pass',
          scoringWeight: 2,
          responseFormat: 'code',
        },
        answerPayload: { code: 'def dedup(nums):\n  pass' },
        onChangeAnswer: () => {},
      })
    );
    assert.ok(qCodingHtml.includes('intermediate'));
    assert.ok(qCodingHtml.includes('Data Structures'));
    assert.ok(qCodingHtml.includes('def dedup(nums):'));

    // 6. All 4 pages mount cleanly under MemoryRouter
    const wrapPage = (Component, initialPath) =>
      renderToStaticMarkup(
        React.createElement(
          MemoryRouter,
          { initialEntries: [initialPath] },
          React.createElement(Component)
        )
      );

    const onboardingHtml = wrapPage(CareerOnboarding, '/skills/onboarding');
    const runnerHtml = wrapPage(AssessmentRunner, '/skills/attempt/att-1');
    const reportHtml = wrapPage(AssessmentReport, '/skills/results/att-1');
    const skillsHtml = wrapPage(Skills, '/skills');

    assert.ok(onboardingHtml.length > 0);
    assert.ok(runnerHtml.length > 0);
    assert.ok(reportHtml.length > 0);
    assert.ok(skillsHtml.length > 0);
  } finally {
    await vite.close();
    restoreDom();
  }
});

test('apiAssessment attaches auth headers, calls expected endpoints, and exposes server error details', async () => {
  const restoreDom = withDomStubs();
  const prevFetch = globalThis.fetch;
  const calls = [];

  const vite = await createServer({
    root: FRONTEND_ROOT,
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const [{ setAuthSession }, apiMod] = await Promise.all([
      vite.ssrLoadModule('/src/lib/authStore.js'),
      vite.ssrLoadModule('/src/lib/apiAssessment.js'),
    ]);
    setAuthSession({
      token: 'test-jwt-token',
      user: { id: 'u-test-1', name: 'Test Candidate', email: 'test@example.com', role: 'user' },
    });

    globalThis.fetch = async (url, init = {}) => {
      calls.push({ url: String(url), method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null, headers: init.headers });
      if (String(url).includes('/attempts/expired/answers')) {
        return new Response(
          JSON.stringify({ ok: false, error: { code: 'ATTEMPT_EXPIRED', message: 'Timer expired', details: { remainingSeconds: 0 } } }),
          { status: 409, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ ok: true, gate: { unlocked: false } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };

    await apiMod.apiGetAssessmentCatalog({ kind: 'technical', search: 'python' });
    await apiMod.apiGetAssessmentGate();
    await apiMod.apiSaveCareerOnboarding({
      careerObjective: 'Build reliable backend platforms and APIs.',
      primaryTargetRole: 'Backend Engineer',
      educationLevel: 'bachelor',
      experienceLevel: 'mid',
      selectedSkillIds: ['s1'],
    });
    await apiMod.apiStartSkillAssessment('skill-1', { difficultyMode: 'comprehensive' });
    await apiMod.apiSubmitAssessmentAttempt('att-1', { currentQuestionIndex: 2, answers: [] });

    assert.equal(calls.length, 5);
    assert.ok(calls[0].url.includes('/assessments/catalog?kind=technical&search=python'));
    assert.equal(calls[1].method, 'GET');
    assert.equal(calls[2].method, 'PUT');
    assert.equal(calls[3].method, 'POST');
    assert.equal(calls[4].method, 'POST');
    assert.equal(calls[1].headers.Authorization, 'Bearer test-jwt-token');

    await assert.rejects(
      () => apiMod.apiSaveAssessmentAnswers('expired', { currentQuestionIndex: 0, answers: [] }),
      (err) => err.status === 409 && err.code === 'ATTEMPT_EXPIRED'
    );
  } finally {
    globalThis.fetch = prevFetch;
    await vite.close();
    restoreDom();
  }
});

test('Stage 2 Frontend: QuestionRenderer shows visual letters A/B/C/D for shuffled options without altering canonical option IDs', async () => {
  const restoreDom = withDomStubs();
  const vite = await createServer({
    root: FRONTEND_ROOT,
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const { default: QuestionRenderer } = await vite.ssrLoadModule('/src/components/assessments/QuestionRenderer.jsx');
    const html = renderToStaticMarkup(
      React.createElement(QuestionRenderer, {
        question: {
          questionId: 'q-shuffled-1',
          order: 0,
          difficulty: 'beginner',
          questionType: 'mcq',
          responseFormat: 'single_choice',
          topicName: 'Core Semantics',
          prompt: 'Which shuffled choice is correct?',
          options: [
            { id: 'c', text: 'Third Canonical Option First Visually' },
            { id: 'a', text: 'First Canonical Option Second Visually' },
          ],
          scoringWeight: 1,
        },
        answerPayload: { selectedOptionId: 'a' },
        onChangeAnswer: () => {},
      })
    );

    assert.ok(html.includes('value="c"'));
    assert.ok(html.includes('value="a"'));
    // Unselected first item displays visual badge "A", selected item preserves canonical value="a"
    assert.ok(html.includes('>A<'));
    assert.ok(html.includes('Third Canonical Option First Visually'));
  } finally {
    await vite.close();
    restoreDom();
  }
});
