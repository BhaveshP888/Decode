import { createGoogleGenerativeAI } from '@ai-sdk/google';
import {
  APICallError,
  InvalidToolInputError,
  NoObjectGeneratedError,
  NoSuchToolError,
  Output,
  RetryError,
  generateText,
  type ModelMessage,
} from 'ai';
import type { z } from 'zod';

const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINIAI_API_KEY;

if (!apiKey) {
  console.warn('Neither GOOGLE_GENERATIVE_AI_API_KEY nor GEMINIAI_API_KEY is defined in environment variables.');
}

// Latest balanced Flash model for agentic, multimodal, and structured tasks
export const CHAT_MODEL_ID = 'gemini-3.8-flash' as const;
// Latest & fastest 3.5 Flash-Lite model for high-throughput, low-latency classification & fallback
export const FALLBACK_CHAT_MODEL_ID = 'gemini-3.5-flash-lite' as const;
// Resilient tertiary Flash vision/text model when 3.8-flash or 3.5-flash-lite encounter spikes
export const TERTIARY_CHAT_MODEL_ID = 'gemini-3-flash-preview' as const;
export const GUARDRAIL_MODEL_ID = 'gemini-3.5-flash-lite' as const;
export const DECISION_GUARDRAIL_MODEL_ID = 'baseten/mammoth-1' as const;
export const EMBEDDING_MODEL_ID = 'gemini-embedding-2' as const;
export const EMBEDDING_DIMENSIONS = 768 as const;

export const FAST_THINKING_PROVIDER_OPTIONS = {
  google: {
    thinkingConfig: {
      thinkingLevel: 'low' as const,
    },
  },
};

export const MINIMAL_THINKING_PROVIDER_OPTIONS = {
  google: {
    thinkingConfig: {
      thinkingLevel: 'minimal' as const,
    },
  },
};

export function hasAiGatewayAuth(): boolean {
  return Boolean(
    process.env.AI_GATEWAY_API_KEY ||
      process.env.VERCEL_OIDC_TOKEN ||
      process.env.VERCEL
  );
}

export const google = createGoogleGenerativeAI({ apiKey });
export const chatModel = google(CHAT_MODEL_ID);
export const fallbackChatModel = google(FALLBACK_CHAT_MODEL_ID);
export const tertiaryChatModel = google(TERTIARY_CHAT_MODEL_ID);
export const guardrailModel = google(GUARDRAIL_MODEL_ID);
export const embeddingModel = google.embeddingModel(EMBEDDING_MODEL_ID);

function extractRootError(error: unknown): unknown {
  if (RetryError.isInstance(error) && error.lastError) {
    return error.lastError;
  }
  return error;
}

export function isRetryableModelAvailabilityError(error: unknown): boolean {
  const root = extractRootError(error);
  if (APICallError.isInstance(root)) {
    if (root.statusCode === 503 || root.statusCode === 429 || root.statusCode === 500) {
      return true;
    }
    if (root.isRetryable) {
      return true;
    }
  }
  const message = root instanceof Error ? root.message : String(root ?? '');
  return /\b(503|429|UNAVAILABLE|high demand|overloaded|rate limit|quota)\b/i.test(message);
}

export function isTimeoutError(error: unknown): boolean {
  const root = extractRootError(error);
  if (
    root instanceof DOMException &&
    (root.name === 'TimeoutError' || root.name === 'AbortError')
  ) {
    return true;
  }
  if (root instanceof Error && (root.name === 'TimeoutError' || root.name === 'AbortError')) {
    return true;
  }
  const message = root instanceof Error ? root.message : String(root ?? '');
  return /\b(timed?\s*out|timeout|aborted)\b/i.test(message);
}

export function shouldFallbackToNextModel(error: unknown): boolean {
  if (isRetryableModelAvailabilityError(error) || isTimeoutError(error)) {
    return true;
  }
  const root = extractRootError(error);
  return NoObjectGeneratedError.isInstance(root);
}

export function isQuotaOrRateLimitError(error: unknown): boolean {
  const root = extractRootError(error);
  if (APICallError.isInstance(root) && root.statusCode === 429) {
    return true;
  }
  const status = (root as { status?: number; statusCode?: number } | undefined)?.status ??
    (root as { status?: number; statusCode?: number } | undefined)?.statusCode;
  if (status === 429) {
    return true;
  }
  const message = root instanceof Error ? root.message : String(root ?? '');
  return /\b(429|rate limit|quota exceeded)\b/i.test(message);
}

export interface StructuredModelCandidate {
  modelId: string;
  model: typeof chatModel;
  thinkingLevel: 'minimal' | 'low';
  timeoutMs: number;
}

export const DEFAULT_STRUCTURED_CANDIDATES: StructuredModelCandidate[] = [
  {
    modelId: CHAT_MODEL_ID,
    model: chatModel,
    thinkingLevel: 'low',
    timeoutMs: 16_000,
  },
  {
    modelId: FALLBACK_CHAT_MODEL_ID,
    model: fallbackChatModel,
    thinkingLevel: 'minimal',
    timeoutMs: 14_000,
  },
  {
    modelId: TERTIARY_CHAT_MODEL_ID,
    model: tertiaryChatModel,
    thinkingLevel: 'low',
    timeoutMs: 18_000,
  },
];

export type StructuredGenerateRunner<TOutput> = (
  candidate: StructuredModelCandidate
) => Promise<TOutput>;

export interface GenerateStructuredOptions<TOutput> {
  schema: z.ZodType<TOutput>;
  prompt?: string;
  messages?: ModelMessage[];
  maxOutputTokens?: number;
  candidates?: StructuredModelCandidate[];
  runner?: StructuredGenerateRunner<TOutput>;
}

/**
 * Generates validated structured output using AI SDK v7 `generateText` + `Output.object`
 * across a bounded multi-model fallback cascade so single-model 503 spikes or stalls
 * fail over cleanly within Vercel's 60s function budget.
 */
export async function generateStructuredWithFallback<TOutput>(
  options: GenerateStructuredOptions<TOutput>
): Promise<{ output: TOutput; modelId: string }> {
  const candidates = options.candidates ?? DEFAULT_STRUCTURED_CANDIDATES;
  let lastError: unknown;

  for (let index = 0; index < candidates.length; index += 1) {
    const candidate = candidates[index];
    try {
      if (options.runner) {
        const output = await options.runner(candidate);
        return { output, modelId: candidate.modelId };
      }

      const providerOptions = {
        google: {
          thinkingConfig: {
            thinkingLevel: candidate.thinkingLevel,
          },
        },
      };

      const abortSignal = AbortSignal.timeout(candidate.timeoutMs);
      const result = options.messages
        ? await generateText({
            model: candidate.model,
            output: Output.object({ schema: options.schema }),
            messages: options.messages,
            maxOutputTokens: options.maxOutputTokens ?? 6000,
            maxRetries: 0,
            abortSignal,
            providerOptions,
          })
        : await generateText({
            model: candidate.model,
            output: Output.object({ schema: options.schema }),
            prompt: options.prompt ?? '',
            maxOutputTokens: options.maxOutputTokens ?? 6000,
            maxRetries: 0,
            abortSignal,
            providerOptions,
          });

      return {
        output: options.schema.parse(result.output),
        modelId: candidate.modelId,
      };
    } catch (error: unknown) {
      lastError = error;
      const hasNextCandidate = index < candidates.length - 1;
      if (!hasNextCandidate || !shouldFallbackToNextModel(error)) {
        throw error;
      }
      const reason = error instanceof Error ? error.message : String(error);
      console.warn(
        `Model ${candidate.modelId} unavailable/timed out (${reason}); falling back to ${candidates[index + 1].modelId}.`
      );
    }
  }

  throw lastError ?? new Error('All configured AI models failed to generate structured output.');
}

export function formatChatStreamError(error: unknown): string {
  if (NoSuchToolError.isInstance(error)) {
    return 'Health Guru attempted to invoke an unsupported tool. Please rephrase your question.';
  }
  if (InvalidToolInputError.isInstance(error)) {
    return 'Health Guru encountered an invalid tool request. Please try asking again.';
  }

  const root = extractRootError(error);
  if (APICallError.isInstance(root)) {
    if (root.statusCode === 503) {
      return 'Gemini is temporarily experiencing high demand. Please retry in a few seconds.';
    }
    if (root.statusCode === 429) {
      return 'AI rate limit reached. Please wait a moment and try again.';
    }
    if (root.statusCode === 401 || root.statusCode === 403) {
      return 'AI service authentication failed. Please verify the Gemini API key configuration.';
    }
  }

  const message = root instanceof Error ? root.message : '';
  if (/high demand|UNAVAILABLE|503/i.test(message)) {
    return 'Gemini is temporarily experiencing high demand. Please retry in a few seconds.';
  }
  if (/rate limit|quota|429/i.test(message)) {
    return 'AI rate limit reached. Please wait a moment and try again.';
  }

  return 'Unable to complete this consultation right now. Please try again in a moment.';
}
