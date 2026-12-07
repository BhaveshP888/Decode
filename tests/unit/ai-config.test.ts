import { describe, expect, it } from 'bun:test';
import { APICallError, RetryError } from 'ai';
import { z } from 'zod';
import {
  DECISION_GUARDRAIL_MODEL_ID,
  DEFAULT_STRUCTURED_CANDIDATES,
  EMBEDDING_DIMENSIONS,
  TERTIARY_CHAT_MODEL_ID,
  chatModel,
  embeddingModel,
  fallbackChatModel,
  formatChatStreamError,
  generateStructuredWithFallback,
  google,
  guardrailModel,
  isQuotaOrRateLimitError,
  isRetryableModelAvailabilityError,
  isTimeoutError,
  shouldFallbackToNextModel,
  tertiaryChatModel,
} from '@/lib/ai';

describe('AI SDK Configuration', () => {
  it('exports configured Vercel AI SDK instances using current Gemini and decision models', () => {
    expect(google).toBeDefined();
    expect(chatModel).toBeDefined();
    expect(fallbackChatModel).toBeDefined();
    expect(guardrailModel).toBeDefined();
    expect(embeddingModel).toBeDefined();
    expect(chatModel.modelId).toBe('gemini-3.8-flash');
    expect(fallbackChatModel.modelId).toBe('gemini-3.5-flash-lite');
    expect(guardrailModel.modelId).toBe('gemini-3.5-flash-lite');
    expect(DECISION_GUARDRAIL_MODEL_ID).toBe('baseten/mammoth-1');
    expect(embeddingModel.modelId).toBe('gemini-embedding-2');
    expect(EMBEDDING_DIMENSIONS).toBe(768);
  });

  it('identifies 503 high-demand and 429 rate-limit RetryErrors as retryable availability errors', () => {
    const api503 = new APICallError({
      message: 'This model is currently experiencing high demand.',
      url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:streamGenerateContent',
      requestBodyValues: {},
      statusCode: 503,
      isRetryable: true,
    });
    const retryErr = new RetryError({
      message: 'Failed after 2 attempts.',
      reason: 'maxRetriesExceeded',
      errors: [api503],
    });

    expect(isRetryableModelAvailabilityError(api503)).toBe(true);
    expect(isRetryableModelAvailabilityError(retryErr)).toBe(true);
    expect(formatChatStreamError(retryErr)).toContain('high demand');
  });

  it('formats non-retryable auth errors without leaking raw internals', () => {
    const api401 = new APICallError({
      message: 'API key not valid',
      url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:streamGenerateContent',
      requestBodyValues: {},
      statusCode: 401,
      isRetryable: false,
    });

    expect(isRetryableModelAvailabilityError(api401)).toBe(false);
    expect(formatChatStreamError(api401)).toContain('authentication failed');
  });

  it('defines a bounded multi-model fallback cascade within the 60s Vercel budget', () => {
    expect(tertiaryChatModel.modelId).toBe(TERTIARY_CHAT_MODEL_ID);
    expect(DEFAULT_STRUCTURED_CANDIDATES.map((c) => c.modelId)).toEqual([
      'gemini-3.8-flash',
      'gemini-3.5-flash-lite',
      'gemini-3-flash-preview',
    ]);
    expect(DEFAULT_STRUCTURED_CANDIDATES.map((c) => c.thinkingLevel)).toEqual([
      'low',
      'minimal',
      'low',
    ]);
    const totalTimeoutMs = DEFAULT_STRUCTURED_CANDIDATES.reduce((sum, c) => sum + c.timeoutMs, 0);
    expect(totalTimeoutMs).toBeLessThan(60_000);
  });

  it('detects TimeoutError, quota errors, and fallback eligibility accurately', () => {
    const timeoutErr = new DOMException('The operation timed out.', 'TimeoutError');
    const api429 = new APICallError({
      message: 'Quota exceeded for quota metric',
      url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent',
      requestBodyValues: {},
      statusCode: 429,
      isRetryable: true,
    });

    expect(isTimeoutError(timeoutErr)).toBe(true);
    expect(shouldFallbackToNextModel(timeoutErr)).toBe(true);
    expect(isQuotaOrRateLimitError(api429)).toBe(true);
    expect(isQuotaOrRateLimitError(timeoutErr)).toBe(false);
  });

  it('falls back across 503 and TimeoutError until a model succeeds', async () => {
    const TestSchema = z.object({ ok: z.boolean() });
    const attempted: string[] = [];

    const result = await generateStructuredWithFallback({
      schema: TestSchema,
      prompt: 'test',
      runner: async (candidate) => {
        attempted.push(candidate.modelId);
        if (candidate.modelId === 'gemini-3.8-flash') {
          throw new APICallError({
            message: 'Model experiencing high demand',
            url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent',
            requestBodyValues: {},
            statusCode: 503,
            isRetryable: true,
          });
        }
        if (candidate.modelId === 'gemini-3.5-flash-lite') {
          throw new DOMException('The operation timed out.', 'TimeoutError');
        }
        return { ok: true };
      },
    });

    expect(attempted).toEqual([
      'gemini-3.8-flash',
      'gemini-3.5-flash-lite',
      'gemini-3-flash-preview',
    ]);
    expect(result).toEqual({
      output: { ok: true },
      modelId: 'gemini-3-flash-preview',
    });
  });

  it('stops immediately on non-retryable auth errors without trying fallback models', async () => {
    const TestSchema = z.object({ ok: z.boolean() });
    const attempted: string[] = [];

    await expect(
      generateStructuredWithFallback({
        schema: TestSchema,
        prompt: 'test',
        runner: async (candidate) => {
          attempted.push(candidate.modelId);
          throw new APICallError({
            message: 'API key not valid',
            url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent',
            requestBodyValues: {},
            statusCode: 401,
            isRetryable: false,
          });
        },
      })
    ).rejects.toThrow('API key not valid');

    expect(attempted).toEqual(['gemini-3.8-flash']);
  });
});
