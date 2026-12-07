import { NextRequest, NextResponse } from 'next/server';
import {
  createUIMessageStream,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  tool,
  toUIMessageStream,
} from 'ai';
import { z } from 'zod';
import {
  CHAT_MODEL_ID,
  FALLBACK_CHAT_MODEL_ID,
  TERTIARY_CHAT_MODEL_ID,
  chatModel,
  fallbackChatModel,
  formatChatStreamError,
  shouldFallbackToNextModel,
  tertiaryChatModel,
} from '@/lib/ai';
import { prisma } from '@/lib/db';
import { sessionsCache } from '@/lib/cache';
import { createClient } from '@/lib/supabase/server';
import { validateHealthDomain, OUT_OF_DOMAIN_REFUSAL } from '@/lib/guardrails/intent';
import {
  GURU_SYSTEM_INSTRUCTION,
  ProductContextSchema,
  buildConversationMessages,
  createOutOfDomainUIMessageResponse,
  deleteChatSessionForUser,
  ensureChatSessionAndSaveUserTurn,
  executeCleanSwapsSearch,
  executePersonalCompatibility,
  executeScanHistory,
  executeToxicologySearch,
  extractMessageText,
  persistAssistantMessage,
  type InputChatMessage,
} from '@/lib/guru';
import {
  RATE_LIMIT_POLICIES,
  apiRateLimiter,
  buildRateLimitHeaders,
} from '@/lib/rate-limit';

export const maxDuration = 60;

const GURU_STREAM_CANDIDATES: Array<{
  modelId: string;
  model: typeof chatModel;
  thinkingLevel: 'minimal' | 'low';
  maxRetries: number;
  firstTokenTimeoutMs?: number;
}> = [
  {
    modelId: CHAT_MODEL_ID,
    model: chatModel,
    thinkingLevel: 'low',
    maxRetries: 0,
    firstTokenTimeoutMs: 8_000,
  },
  {
    modelId: FALLBACK_CHAT_MODEL_ID,
    model: fallbackChatModel,
    thinkingLevel: 'minimal',
    maxRetries: 0,
    firstTokenTimeoutMs: 8_000,
  },
  {
    modelId: TERTIARY_CHAT_MODEL_ID,
    model: tertiaryChatModel,
    thinkingLevel: 'low',
    maxRetries: 1,
  },
];

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const sessionId = req.nextUrl.searchParams.get('sessionId')?.trim();
    if (sessionId) {
      const session = await prisma.chatSession.findFirst({
        where: { id: sessionId, userId: user.id },
        select: {
          id: true,
          title: true,
          createdAt: true,
          updatedAt: true,
          messages: {
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              role: true,
              content: true,
              createdAt: true,
            },
          },
        },
      });

      if (!session) {
        return NextResponse.json({ error: 'Consultation session not found.' }, { status: 404 });
      }

      return NextResponse.json({ session });
    }

    const mode = req.nextUrl.searchParams.get('mode');
    if (mode === 'summary') {
      const sessions = await sessionsCache.getOrCompute(`sessions:${user.id}:summary`, async () => {
        const rows = await prisma.chatSession.findMany({
          where: { userId: user.id },
          orderBy: { updatedAt: 'desc' },
          take: 25,
          select: {
            id: true,
            title: true,
            createdAt: true,
            updatedAt: true,
            _count: {
              select: { messages: true },
            },
          },
        });
        return rows.map((row) => ({
          id: row.id,
          title: row.title,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          messageCount: row._count.messages,
        }));
      });

      return NextResponse.json({ sessions });
    }

    const sessions = await sessionsCache.getOrCompute(`sessions:${user.id}:full`, async () => {
      return await prisma.chatSession.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: 'desc' },
        take: 25,
        include: {
          messages: {
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              role: true,
              content: true,
              createdAt: true,
            },
          },
        },
      });
    });

    return NextResponse.json({ sessions });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Failed to load Health Guru sessions:', message);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const rateLimit = apiRateLimiter.check(`guru:${user.id}`, RATE_LIMIT_POLICIES.guruChat);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many chat requests. Please wait a moment and try again.' },
        { status: 429, headers: buildRateLimitHeaders(rateLimit) }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    const body = rawBody as {
      messages?: unknown;
      sessionId?: unknown;
      productContext?: unknown;
    };
    const rawMessages: InputChatMessage[] = Array.isArray(body.messages)
      ? (body.messages as InputChatMessage[])
      : [];
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId : undefined;
    const lastUserMessage = extractMessageText(
      [...rawMessages].reverse().find((m) => m.role === 'user')
    );

    const lastUserIndex = rawMessages.map((m) => m.role).lastIndexOf('user');
    const priorMessages = lastUserIndex > 0 ? rawMessages.slice(Math.max(0, lastUserIndex - 4), lastUserIndex) : [];
    const recentContext = priorMessages
      .map((m) => {
        const text = extractMessageText(m).trim();
        return text ? `${m.role}: ${text.slice(0, 240)}` : '';
      })
      .filter(Boolean)
      .join('\n');

    // Overlap domain gatekeeper with existing-session ownership verification to avoid a sequential DB round-trip
    const trimmedSessionId = sessionId?.trim();
    const [domainCheck, preverifiedSession] = await Promise.all([
      validateHealthDomain(lastUserMessage, {
        recentContext: recentContext || undefined,
      }),
      trimmedSessionId
        ? prisma.chatSession.findFirst({
            where: { id: trimmedSessionId, userId: user.id },
            select: { id: true },
          })
        : Promise.resolve(null),
    ]);
    if (!domainCheck.isPermitted) {
      return createOutOfDomainUIMessageResponse(
        domainCheck.responseMessage || OUT_OF_DOMAIN_REFUSAL
      );
    }

    // Ensure ChatSession exists and persist the incoming user turn (non-fatal on DB errors)
    const resolvedSessionId = await ensureChatSessionAndSaveUserTurn(
      user.id,
      user.email,
      trimmedSessionId,
      lastUserMessage,
      prisma,
      { preverifiedSessionId: preverifiedSession?.id }
    );

    let systemInstruction = GURU_SYSTEM_INSTRUCTION;
    const parsedContext = ProductContextSchema.safeParse(body.productContext);
    if (parsedContext.success) {
      const ctx = parsedContext.data;
      const contextLines: string[] = [];
      if (ctx.productName) contextLines.push(`Product: ${ctx.productName}`);
      if (typeof ctx.purityScore === 'number') {
        contextLines.push(`Biochemical Purity Score: ${ctx.purityScore}/10`);
      }
      if (ctx.allergenAlert?.hasConflict && ctx.allergenAlert.conflictingAllergens.length > 0) {
        contextLines.push(
          `FLAGGED USER ALLERGEN CONFLICTS: ${ctx.allergenAlert.conflictingAllergens.join(', ')}`
        );
      }
      if (ctx.ingredients && ctx.ingredients.length > 0) {
        const ingredientSummary = ctx.ingredients
          .slice(0, 30)
          .map((ing) => `${ing.name}${ing.riskLevel ? ` (${ing.riskLevel} risk)` : ''}`)
          .join(', ');
        contextLines.push(`Scanned Ingredients: ${ingredientSummary}`);
      }
      if (ctx.summary) {
        contextLines.push(`Scan Summary: ${ctx.summary}`);
      }
      if (contextLines.length > 0) {
        systemInstruction = `${GURU_SYSTEM_INSTRUCTION}\n\nACTIVE SCANNED PRODUCT CONTEXT:\n${contextLines.join('\n')}`;
      }
    }

    const conversationMessages = buildConversationMessages(rawMessages);
    if (conversationMessages.length === 0) {
      return NextResponse.json({ error: 'At least one message is required.' }, { status: 400 });
    }

    const scanHistorySchema = z.object({ limitDays: z.number().default(30) });
    const toxicologySchema = z.object({ ingredientName: z.string(), query: z.string() });
    const cleanSwapsSchema = z.object({ category: z.string() });
    const compatibilitySchema = z.object({ ingredients: z.array(z.string()) });

    const scanHistoryTool = tool({
      description: "Query the user's scan history and consumed products from the last 30 days.",
      inputSchema: scanHistorySchema,
      execute: async ({ limitDays }: { limitDays: number }) => {
        return await executeScanHistory(user.id, limitDays);
      },
    });

    const searchToxicologyTool = tool({
      description:
        'Query verified EFSA and FDA toxicological monographs for a specific chemical additive or drug excipient.',
      inputSchema: toxicologySchema,
      execute: async ({ query, ingredientName }: { query: string; ingredientName: string }) => {
        return await executeToxicologySearch(query || ingredientName);
      },
    });

    const cleanSwapsTool = tool({
      description:
        'Find cleaner product alternatives in the same category that avoid harmful additives.',
      inputSchema: cleanSwapsSchema,
      execute: async ({ category }: { category: string }) => {
        return await executeCleanSwapsSearch(user.id, category);
      },
    });

    const personalCompatibilityTool = tool({
      description:
        "Check if a list of ingredients conflicts with the user's saved allergen and health profile.",
      inputSchema: compatibilitySchema,
      execute: async ({ ingredients }: { ingredients: string[] }) => {
        return await executePersonalCompatibility(user.id, ingredients);
      },
    });

    const guruTools = {
      getUserScanHistory: scanHistoryTool,
      searchIngredientToxicology: searchToxicologyTool,
      findCleanSwaps: cleanSwapsTool,
      checkPersonalCompatibility: personalCompatibilityTool,
    };

    const runGuruStream = (
      model: typeof chatModel,
      options: {
        maxRetries: number;
        thinkingLevel: 'minimal' | 'low';
        abortSignal?: AbortSignal;
      }
    ) =>
      streamText({
        model,
        instructions: systemInstruction,
        messages: conversationMessages,
        maxRetries: options.maxRetries,
        abortSignal: options.abortSignal,
        stopWhen: isStepCount(3),
        tools: guruTools,
        providerOptions: {
          google: {
            thinkingConfig: {
              thinkingLevel: options.thinkingLevel,
            },
          },
        },
        onError: ({ error }) => {
          console.error('Health Guru stream error:', error);
        },
        onFinish: async ({ text, toolCalls }) => {
          // Asynchronous persistence to PostgreSQL ChatMessage
          if (text.trim().length > 0) {
            await persistAssistantMessage(resolvedSessionId, text, toolCalls, user.id);
          }
        },
      });

    const stream = createUIMessageStream({
      onError: formatChatStreamError,
      execute: async ({ writer }) => {
        let sentStart = false;

        for (let index = 0; index < GURU_STREAM_CANDIDATES.length; index += 1) {
          const candidate = GURU_STREAM_CANDIDATES[index];
          const nextCandidate = GURU_STREAM_CANDIDATES[index + 1];
          const isLastCandidate = !nextCandidate;

          if (isLastCandidate) {
            const terminalResult = runGuruStream(candidate.model, {
              maxRetries: candidate.maxRetries,
              thinkingLevel: candidate.thinkingLevel,
            });
            writer.merge(
              toUIMessageStream({
                stream: terminalResult.stream,
                tools: guruTools,
                sendStart: !sentStart,
                onError: formatChatStreamError,
              })
            );
            return;
          }

          let candidateError: unknown = null;
          let hasEmittedContent = false;
          let candidateTimedOut = false;
          let shouldFallback = false;

          const candidateAbort = new AbortController();
          const startupTimer = candidate.firstTokenTimeoutMs
            ? setTimeout(() => {
                if (!hasEmittedContent) {
                  candidateTimedOut = true;
                  candidateAbort.abort();
                }
              }, candidate.firstTokenTimeoutMs)
            : undefined;

          const candidateResult = runGuruStream(candidate.model, {
            maxRetries: candidate.maxRetries,
            thinkingLevel: candidate.thinkingLevel,
            abortSignal: candidateAbort.signal,
          });
          const candidateUIStream = toUIMessageStream({
            stream: candidateResult.stream,
            tools: guruTools,
            onError: (err) => {
              candidateError = err;
              return formatChatStreamError(err);
            },
          });

          const reader = candidateUIStream.getReader();
          try {
            while (true) {
              const { value, done } = await reader.read();
              if (done) {
                if (!hasEmittedContent && candidateTimedOut) {
                  shouldFallback = true;
                }
                break;
              }

              if (
                (value.type === 'error' || value.type === 'abort') &&
                !hasEmittedContent &&
                (candidateTimedOut || shouldFallbackToNextModel(candidateError))
              ) {
                shouldFallback = true;
                break;
              }

              if (value.type === 'start') {
                if (sentStart) {
                  continue;
                }
                sentStart = true;
              } else if (
                value.type === 'text-delta' ||
                value.type === 'tool-input-start' ||
                value.type === 'tool-input-available'
              ) {
                hasEmittedContent = true;
                if (startupTimer) clearTimeout(startupTimer);
              } else if (value.type === 'finish' && !hasEmittedContent && candidateTimedOut) {
                shouldFallback = true;
                break;
              }

              writer.write(value);
            }
          } catch (readError: unknown) {
            if (
              !hasEmittedContent &&
              (candidateTimedOut || shouldFallbackToNextModel(readError))
            ) {
              candidateError = readError;
              shouldFallback = true;
            } else {
              throw readError;
            }
          } finally {
            if (startupTimer) clearTimeout(startupTimer);
            if (shouldFallback) {
              await reader.cancel().catch(() => {});
            }
            reader.releaseLock();
          }

          if (shouldFallback) {
            console.warn(
              `Guru model ${candidate.modelId} ${candidateTimedOut ? 'timed out waiting for first token' : 'unavailable'}; falling back to ${nextCandidate.modelId}.`
            );
            continue;
          }

          return;
        }
      },
    });

    const responseHeaders = resolvedSessionId
      ? { 'X-Chat-Session-Id': resolvedSessionId }
      : undefined;
    return createUIMessageStreamResponse({
      stream,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error('Health Guru endpoint error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const urlSessionId = req.nextUrl.searchParams.get('sessionId');
    let bodySessionId: string | undefined;
    if (!urlSessionId) {
      try {
        const raw = (await req.json()) as { sessionId?: unknown };
        if (typeof raw?.sessionId === 'string') {
          bodySessionId = raw.sessionId;
        }
      } catch {
        // Ignore empty or non-JSON body when sessionId query param is missing
      }
    }

    const sessionId = (urlSessionId ?? bodySessionId ?? '').trim();
    if (!sessionId) {
      return NextResponse.json({ error: 'Valid sessionId is required.' }, { status: 400 });
    }

    const { deleted } = await deleteChatSessionForUser(user.id, sessionId);
    if (!deleted) {
      return NextResponse.json({ error: 'Consultation session not found.' }, { status: 404 });
    }

    return NextResponse.json({ deleted: true, sessionId });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Failed to delete Health Guru session:', message);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
