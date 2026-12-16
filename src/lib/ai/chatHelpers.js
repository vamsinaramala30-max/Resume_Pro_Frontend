/**
 * Classifies AI HTTP/network errors consistently across chat, ATS, and writing panels
 * so user daily quota, upstream provider quota exhaustion, application rate limits,
 * and transient errors surface distinct, actionable states without uncontrolled retries.
 *
 * @param {any} err
 * @param {string} [fallbackMessage]
 */
export function formatAIErrorState(err, fallbackMessage = 'Failed to connect to AI service. No usage was deducted.') {
  const status = Number(err?.status) || 0;
  const code = String(err?.code || err?.details?.code || '').trim();
  const details = err?.details && typeof err.details === 'object' ? err.details : {};
  const rawMessage = typeof err?.message === 'string' && err.message.trim() ? err.message.trim() : fallbackMessage;

  const rawRetryAfter = err?.retryAfterSeconds ?? details?.retryAfterSeconds;
  const parsedRetryAfter = Number(rawRetryAfter);
  const hasExplicitRetryAfter =
    rawRetryAfter !== null &&
    rawRetryAfter !== undefined &&
    rawRetryAfter !== '' &&
    Number.isFinite(parsedRetryAfter) &&
    parsedRetryAfter > 0;

  if (code === 'AI_QUOTA_EXCEEDED' || details?.source === 'user_daily_quota') {
    return {
      kind: 'user_quota',
      status: status || 429,
      code: 'AI_QUOTA_EXCEEDED',
      message: rawMessage,
      retryable: false,
      retryAfterSeconds: 0,
      details,
    };
  }

  if (code === 'AI_PROVIDER_QUOTA_EXHAUSTED' || details?.source === 'ai_provider_quota') {
    return {
      kind: 'provider_quota',
      status: status || 503,
      code: 'AI_PROVIDER_QUOTA_EXHAUSTED',
      message: rawMessage,
      retryable: false,
      retryAfterSeconds: 0,
      details,
    };
  }

  if (code === 'AI_UNAVAILABLE' || code === 'AI_PROVIDER_AUTH_FAILED') {
    return {
      kind: 'unavailable',
      status: status || 503,
      code,
      message: rawMessage,
      retryable: false,
      retryAfterSeconds: 0,
      details,
    };
  }

  if (status === 401) {
    return {
      kind: 'auth',
      status: 401,
      code: code || 'UNAUTHENTICATED',
      message: rawMessage || 'Session expired. Please sign in again.',
      retryable: false,
      retryAfterSeconds: 0,
      details,
    };
  }

  if (
    status === 429 ||
    code === 'RATE_LIMITED' ||
    code === 'AI_PROVIDER_RATE_LIMITED' ||
    code === 'AI_CONCURRENCY_LIMITED'
  ) {
    const waitSec = hasExplicitRetryAfter ? Math.min(300, Math.ceil(parsedRetryAfter)) : 5;
    return {
      kind: 'rate_limit',
      status: 429,
      code: code || 'RATE_LIMITED',
      message: rawMessage,
      retryable: true,
      retryAfterSeconds: waitSec,
      details,
    };
  }

  return {
    kind: 'error',
    status,
    code: code || 'AI_REQUEST_FAILED',
    message: rawMessage,
    retryable: true,
    retryAfterSeconds: 0,
    details,
  };
}
