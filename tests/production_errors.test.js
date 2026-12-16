import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

import { calculateATSScore } from '../src/lib/atsScore.js';
import {
  isResumeContentEmpty,
  normalizeLocalAtsScore,
  parseATSAnalysisResponse,
} from '../src/lib/ai/atsContract.js';
import { formatAIErrorState } from '../src/lib/ai/chatHelpers.js';
import {
  apiRequest,
  buildApiErrorFromResponse,
  parseRetryAfterSeconds,
} from '../src/lib/apiClient.js';
import { createEmptyResumeV2 } from '../src/lib/resume/schemaV2.js';
import { SAMPLE_RESUME_DATA } from '../src/lib/templateSamples.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_ROOT = path.resolve(__dirname, '..');

test('Error 1: atsContract safely normalizes local ATS scores and backend responses without fabricating scores', () => {
  // 1. Missing ats & missing data -> no fabricated score
  const missingBoth = normalizeLocalAtsScore(undefined, undefined);
  assert.equal(missingBoth.hasScore, false);
  assert.equal(missingBoth.total, null);
  assert.equal(missingBoth.grade, '—');

  // 2. Partial/malformed ats object without finite total -> no crash, no fabricated score
  const malformed = normalizeLocalAtsScore({ breakdown: { summary: { score: 5, max: 15 } } }, SAMPLE_RESUME_DATA);
  assert.equal(malformed.hasScore, false);
  assert.equal(malformed.total, null);
  assert.equal(malformed.breakdown.summary.score, 5);

  // 3. Omitted ats prop with valid resumeData -> derives deterministic score (not fabricated)
  const derived = normalizeLocalAtsScore(undefined, SAMPLE_RESUME_DATA);
  assert.equal(derived.hasScore, true);
  assert.ok(derived.total > 0);
  assert.equal(isResumeContentEmpty(createEmptyResumeV2()), true);
  assert.equal(isResumeContentEmpty(SAMPLE_RESUME_DATA), false);

  // 4. Empty backend ATS response -> rejected cleanly without fabricated score
  const emptyParsed = parseATSAnalysisResponse({ ok: true }, 'ai');
  assert.equal(emptyParsed.ok, false);
  assert.equal(emptyParsed.isEmpty, true);
  assert.equal(emptyParsed.report, null);

  // 5. Partial backend response -> safely normalized with isPartial=true
  const partialParsed = parseATSAnalysisResponse({ atsScore: 74, matchedKeywords: ['React', 42] }, 'ai');
  assert.equal(partialParsed.ok, true);
  assert.equal(partialParsed.isPartial, true);
  assert.equal(partialParsed.report.atsScore, 74);
  assert.equal(partialParsed.report.total, 74);
  assert.equal(partialParsed.report.grade, 'B');
  assert.deepEqual(partialParsed.report.matchedKeywords, ['React']);
  assert.deepEqual(partialParsed.report.missingKeywords, []);
  assert.deepEqual(partialParsed.report.criteriaBreakdown, []);

  // 6. Both /analyze ({ diagnostic }) and /ats ({ report, ... }) unwrap to one consistent contract
  const diagParsed = parseATSAnalysisResponse(
    {
      ok: true,
      diagnostic: {
        atsScore: 81,
        matchedKeywords: ['Node.js'],
        missingKeywords: ['Docker'],
        criteriaBreakdown: [{ id: 'structure', label: 'Resume Structure', score: 85 }],
        scoreExplanation: 'Solid match.',
      },
    },
    'deterministic'
  );
  assert.equal(diagParsed.ok, true);
  assert.equal(diagParsed.isPartial, false);
  assert.equal(diagParsed.report.source, 'deterministic');
  assert.equal(diagParsed.report.total, 81);
});

test('Error 1: ATSAnalysisPanel and WorkspaceToolbar render safely across undefined, empty, and valid ATS props, and WorkspaceBuilder wires ats + ErrorBoundary', async () => {
  const vite = await createServer({
    root: FRONTEND_ROOT,
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const atsPanelMod = await vite.ssrLoadModule('/src/components/ai/ATSAnalysisPanel.jsx');
    const toolbarMod = await vite.ssrLoadModule('/src/components/builder/WorkspaceToolbar.jsx');
    const boundaryMod = await vite.ssrLoadModule('/src/components/ErrorBoundary.jsx');

    const ATSAnalysisPanel = atsPanelMod.default;
    const WorkspaceToolbar = toolbarMod.default;
    const { ErrorBoundary } = boundaryMod;

    // 1. Missing ats & missing data (the exact crash vector) renders cleanly
    const noPropsHtml = renderToStaticMarkup(
      React.createElement(MemoryRouter, null, React.createElement(ATSAnalysisPanel, {})),
    );
    assert.match(noPropsHtml, /Score unavailable/);
    assert.match(noPropsHtml, /Ready to inspect detailed ATS compatibility/);

    // 2. Partial/malformed ats prop renders cleanly without crashing
    const partialAtsHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(ATSAnalysisPanel, { data: SAMPLE_RESUME_DATA, ats: {} }),
      ),
    );
    assert.match(partialAtsHtml, /Score unavailable/);

    // 3. Empty resume with omitted ats prop renders 0% (F) and empty-resume notice
    const emptyResumeHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(ATSAnalysisPanel, { data: createEmptyResumeV2() }),
      ),
    );
    assert.match(emptyResumeHtml, /0% \(F\)/);
    assert.match(emptyResumeHtml, /Your resume draft is currently empty/);

    // 4. Full valid ats prop renders expected score
    const validAts = calculateATSScore(SAMPLE_RESUME_DATA);
    const fullHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(ATSAnalysisPanel, { data: SAMPLE_RESUME_DATA, ats: validAts }),
      ),
    );
    assert.match(fullHtml, new RegExp(`${validAts.total}% \\(${validAts.grade.replace('+', '\\+')}\\)`));

    // 5. WorkspaceToolbar with undefined ats does not crash
    const toolbarHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(WorkspaceToolbar, {
          title: 'Test Resume',
          onTitleChange: () => {},
          syncState: 'local',
          ats: undefined,
          aiQuota: {},
          mobilePane: 'editor',
          onMobilePaneChange: () => {},
        }),
      ),
    );
    assert.match(toolbarHtml, /ATS —/);

    // 6. ErrorBoundary supports custom isolated fallback (tested via React ErrorBoundary lifecycle)
    const errObj = new Error('Simulated panel error');
    const derivedState = ErrorBoundary.getDerivedStateFromError(errObj);
    assert.equal(derivedState.hasError, true);
    const boundary = new ErrorBoundary({
      fallback: ({ error }) => React.createElement('div', null, `Isolated ATS Fallback: ${error.message}`),
      children: React.createElement('div', null, 'Normal Child'),
    });
    boundary.state = { ...derivedState, errorInfo: null };
    const isolatedHtml = renderToStaticMarkup(boundary.render());
    assert.match(isolatedHtml, /Isolated ATS Fallback: Simulated panel error/);

    // 7. WorkspaceBuilder source passes ats={ats} to ATSAnalysisPanel and isolates with ErrorBoundary
    const wbSrc = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/pages/WorkspaceBuilder.jsx'), 'utf8');
    const atsBlockMatch = wbSrc.match(/<ATSAnalysisPanel[\s\S]*?\/>/);
    assert.ok(atsBlockMatch, 'ATSAnalysisPanel JSX usage must exist in WorkspaceBuilder');
    assert.match(atsBlockMatch[0], /\bats=\{ats\}/);
    assert.match(wbSrc, /<ErrorBoundary fallback=\{renderPanelFallback\('ATS Analysis'\)\}>/);
  } finally {
    await vite.close();
  }
});

test('Error 2: AI client parses Retry-After, performs zero uncontrolled retries on 429, and classifies quota vs rate limit cleanly', async () => {
  // 1. Header parsing
  assert.equal(parseRetryAfterSeconds(new Headers({ 'Retry-After': '12' }), {}), 12);
  assert.equal(parseRetryAfterSeconds(new Headers({ 'RateLimit-Reset': '25' }), {}), 25);
  assert.equal(
    parseRetryAfterSeconds(new Headers(), { error: { details: { retryAfterSeconds: 9 } } }),
    9
  );

  // 2. buildApiErrorFromResponse attaches retryAfterSeconds & details
  const mockRes = {
    status: 429,
    statusText: 'Too Many Requests',
    headers: new Headers({ 'Retry-After': '8' }),
  };
  const builtErr = buildApiErrorFromResponse(mockRes, {
    error: { code: 'AI_PROVIDER_RATE_LIMITED', message: 'Upstream busy' },
  });
  assert.equal(builtErr.status, 429);
  assert.equal(builtErr.code, 'AI_PROVIDER_RATE_LIMITED');
  assert.equal(builtErr.retryAfterSeconds, 8);

  // 3. Error classification distinguishes user quota, provider quota, and retryable rate limits
  const userQuotaState = formatAIErrorState({
    status: 429,
    code: 'AI_QUOTA_EXCEEDED',
    message: 'Daily AI limit reached',
  });
  assert.equal(userQuotaState.kind, 'user_quota');
  assert.equal(userQuotaState.retryable, false);

  const providerQuotaState = formatAIErrorState({
    status: 503,
    code: 'AI_PROVIDER_QUOTA_EXHAUSTED',
    message: 'Provider quota exhausted',
  });
  assert.equal(providerQuotaState.kind, 'provider_quota');
  assert.equal(providerQuotaState.retryable, false);

  const rateLimitState = formatAIErrorState(builtErr);
  assert.equal(rateLimitState.kind, 'rate_limit');
  assert.equal(rateLimitState.retryable, true);
  assert.equal(rateLimitState.retryAfterSeconds, 8);

  // 4. apiRequest makes exactly 1 request on 429 (no automatic retry loops)
  const origFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls += 1;
    return new Response(
      JSON.stringify({
        ok: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many AI requests',
          details: { source: 'application_rate_limit', retryAfterSeconds: 11 },
        },
      }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': '11',
        },
      }
    );
  };

  try {
    await assert.rejects(
      () =>
        apiRequest('/ai/chat', {
          method: 'POST',
          token: 'test-token',
          auth: true,
          body: { messages: [{ role: 'user', content: 'hi' }] },
        }),
      (err) => {
        assert.equal(err.status, 429);
        assert.equal(err.code, 'RATE_LIMITED');
        assert.equal(err.retryAfterSeconds, 11);
        return true;
      }
    );
    assert.equal(fetchCalls, 1);
  } finally {
    globalThis.fetch = origFetch;
  }

  // 5. Verify ChatBotAIAssistant and AIAssistantModal implement synchronous locks, cooldowns, and mobile viewport constraints
  const chatBotSrc = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/components/ai/ChatBotAIAssistant.jsx'), 'utf8');
  assert.match(chatBotSrc, /inFlightRef\.current/);
  assert.match(chatBotSrc, /cooldownSeconds/);
  assert.match(chatBotSrc, /formatAIErrorState/);

  const modalSrc = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/components/ai/AIAssistantModal.jsx'), 'utf8');
  assert.match(modalSrc, /inFlightRef\.current/);
  assert.match(modalSrc, /cooldownSeconds/);
  assert.match(modalSrc, /100dvh/);
});
