import {
  createUIMessageStream,
  createUIMessageStreamResponse,
} from 'ai';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import {
  cleanSwapsCache,
  invalidateUserSessionCaches,
  toxicologyCache,
} from '@/lib/cache';
import { getCachedUserProfile } from '@/lib/data/user-profile';
import { OUT_OF_DOMAIN_REFUSAL } from '@/lib/guardrails/intent';
import { findCleanerSwaps, searchToxicologyVector, generateTextEmbedding } from '@/lib/db/vectors';
import { buildUserUpsertData } from '@/lib/profile';
import { matchesAllergen } from '@/lib/scan';

export const GURU_SYSTEM_INSTRUCTION = `You are Decode's personal Health Guru, an expert nutritional, food science, and pharmaceutical wellness advisor.
You help users understand food ingredients, dietary choices, everyday symptoms, supplements, and pharmaceutical drug information (including regional/international OTC and prescription brand names, mechanisms, common side effects, inactive pill excipients, and food-drug interactions).
CRITICAL RULES:
1. Never dispense clinical medical prescriptions, alter drug dosages, or diagnose clinical diseases.
2. For all pharmaceutical or food-drug interaction inquiries, explain the biochemical mechanism clearly and ALWAYS conclude with: "Consult your prescribing physician or pharmacist before modifying any medication schedule."
3. Reject non-health queries strictly: if a user's question is unrelated to human health, wellness, nutrition, food, supplements, symptoms, or medications (for example programming, mathematics, history, trivia, sports, politics, entertainment, or creative writing), respond with ONLY this exact refusal sentence: "${OUT_OF_DOMAIN_REFUSAL}" Keep all permitted health responses concise, objective, and evidence-grounded.`;

export interface InputChatMessagePart {
  type: string;
  text?: string;
}

export interface InputChatMessage {
  role: string;
  content?: string;
  parts?: InputChatMessagePart[];
}

export const ProductContextSchema = z.object({
  productName: z.string().optional(),
  purityScore: z.number().optional(),
  summary: z.string().optional(),
  ingredients: z
    .array(
      z.object({
        name: z.string(),
        normalisedName: z.string().optional(),
        riskLevel: z.enum(['low', 'moderate', 'high']).optional(),
        allergenConflict: z.boolean().optional(),
      })
    )
    .optional(),
  allergenAlert: z
    .object({
      hasConflict: z.boolean(),
      conflictingAllergens: z.array(z.string()),
    })
    .optional(),
});

export function extractMessageText(message: InputChatMessage | undefined): string {
  if (!message) return '';
  if (typeof message.content === 'string') return message.content;
  if (Array.isArray(message.parts)) {
    return message.parts
      .filter(
        (part): part is { type: 'text'; text: string } =>
          part.type === 'text' && typeof part.text === 'string'
      )
      .map((part) => part.text)
      .join('');
  }
  return '';
}

export function buildConversationMessages(
  messages: InputChatMessage[]
): Array<{ role: 'user' | 'assistant'; content: string }> {
  return messages
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .slice(-6)
    .map((m) => ({
      role: (m.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
      content: extractMessageText(m),
    }))
    .filter((m) => m.content.trim().length > 0);
}

export function buildSanitizedMessages(
  messages: InputChatMessage[],
  systemInstruction: string = GURU_SYSTEM_INSTRUCTION
): Array<{ role: 'system' | 'user' | 'assistant'; content: string }> {
  return [
    { role: 'system', content: systemInstruction },
    ...messages.slice(-6).map((m) => ({
      role: (m.role === 'user' || m.role === 'assistant' ? m.role : 'user') as 'user' | 'assistant',
      content: extractMessageText(m),
    })),
  ];
}

export function createOutOfDomainResponse(refusalText: string = OUT_OF_DOMAIN_REFUSAL): Response {
  return new Response(`0:${JSON.stringify(refusalText + '\n')}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

export function createOutOfDomainUIMessageResponse(
  refusalText: string = OUT_OF_DOMAIN_REFUSAL
): Response {
  const partId = 'out-of-domain-refusal';
  const stream = createUIMessageStream({
    execute: ({ writer }) => {
      writer.write({ type: 'start' });
      writer.write({ type: 'text-start', id: partId });
      writer.write({ type: 'text-delta', id: partId, delta: refusalText });
      writer.write({ type: 'text-end', id: partId });
      writer.write({ type: 'finish' });
    },
  });
  return createUIMessageStreamResponse({ stream });
}

export function evaluateAllergenCompatibility(
  userAllergens: string[],
  ingredients: string[]
): { hasConflict: boolean; matchedConflicts: string[] } {
  if (!userAllergens.length || !ingredients.length) {
    return { hasConflict: false, matchedConflicts: [] };
  }
  const matched = ingredients.filter((ing) =>
    userAllergens.some((allergen) => matchesAllergen(ing, allergen))
  );
  return {
    hasConflict: matched.length > 0,
    matchedConflicts: matched,
  };
}

export async function executeScanHistory(userId: string, limitDays: number = 30) {
  const since = new Date(Date.now() - limitDays * 24 * 60 * 60 * 1000);
  return await prisma.scan.findMany({
    where: { userId, createdAt: { gte: since } },
    select: { productName: true, overallScore: true, summary: true, createdAt: true },
    take: 10,
    orderBy: { createdAt: 'desc' },
  });
}

export async function executeToxicologySearch(query: string) {
  const normalizedKey = `tox:${query.trim().toLowerCase()}`;
  try {
    return await toxicologyCache.getOrCompute(normalizedKey, async () => {
      const embedding = await generateTextEmbedding(query);
      return await searchToxicologyVector({ queryEmbedding: embedding, limit: 2 });
    });
  } catch (error: unknown) {
    console.warn(
      'Toxicology vector search failed; continuing without citations:',
      error instanceof Error ? error.message : String(error)
    );
    return [];
  }
}

export async function executeCleanSwapsSearch(userId: string, category: string) {
  try {
    const profile = await getCachedUserProfile(userId);
    const userAllergens = profile?.allergens || [];
    const normalizedKey = `swaps:${userId}:${category.trim().toLowerCase()}`;
    return await cleanSwapsCache.getOrCompute(normalizedKey, async () => {
      const embedding = await generateTextEmbedding(category);
      return await findCleanerSwaps({ targetEmbedding: embedding, category, userAllergens, limit: 3 });
    });
  } catch (error: unknown) {
    console.warn(
      'Cleaner swaps vector search failed; continuing without swap results:',
      error instanceof Error ? error.message : String(error)
    );
    return [];
  }
}

export async function executePersonalCompatibility(userId: string, ingredients: string[]) {
  const profile = await getCachedUserProfile(userId);
  const userAllergens = profile?.allergens || [];
  return evaluateAllergenCompatibility(userAllergens, ingredients);
}

export interface ChatPersistenceClient {
  user: {
    upsert: (args: ReturnType<typeof buildUserUpsertData>) => Promise<unknown>;
  };
  chatSession: {
    findFirst: (args: {
      where: { id: string; userId: string };
      select: { id: true };
    }) => Promise<{ id: string } | null>;
    create: (args: {
      data: { userId: string; title: string };
      select: { id: true };
    }) => Promise<{ id: string }>;
    update: (args: {
      where: { id: string };
      data: { updatedAt: Date };
    }) => Promise<unknown>;
  };
  chatMessage: {
    create: (args: {
      data: {
        sessionId: string;
        role: string;
        content: string;
      };
    }) => Promise<unknown>;
  };
}

export interface ChatDeleteClient {
  chatSession: {
    deleteMany: (args: {
      where: { id: string; userId: string };
    }) => Promise<{ count: number }>;
  };
}

export function buildChatSessionTitle(message: string, maxLength: number = 60): string {
  const normalized = message.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return 'Health Consultation';
  }
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, Math.max(1, maxLength - 1)).trimEnd()}…`;
}

export interface EnsureChatSessionOptions {
  preverifiedSessionId?: string;
}

export async function ensureChatSessionAndSaveUserTurn(
  userId: string,
  userEmail: string | null | undefined,
  existingSessionId: string | undefined,
  userMessage: string,
  db: ChatPersistenceClient = prisma,
  options: EnsureChatSessionOptions = {}
): Promise<string | undefined> {
  const trimmedMessage = userMessage.trim();
  try {
    let resolvedSessionId: string | undefined = options.preverifiedSessionId;

    // Check existing session ownership first to skip redundant user upsert on follow-up turns
    if (!resolvedSessionId && existingSessionId && existingSessionId.trim().length > 0) {
      const existing = await db.chatSession.findFirst({
        where: { id: existingSessionId.trim(), userId },
        select: { id: true },
      });
      if (existing) {
        resolvedSessionId = existing.id;
      }
    }

    if (!resolvedSessionId) {
      await db.user.upsert(buildUserUpsertData(userId, userEmail));
      const created = await db.chatSession.create({
        data: {
          userId,
          title: buildChatSessionTitle(trimmedMessage),
        },
        select: { id: true },
      });
      resolvedSessionId = created.id;

      if (trimmedMessage.length > 0) {
        await db.chatMessage.create({
          data: {
            sessionId: resolvedSessionId,
            role: 'user',
            content: trimmedMessage,
          },
        });
      }
    } else {
      const updatePromise = db.chatSession.update({
        where: { id: resolvedSessionId },
        data: { updatedAt: new Date() },
      });
      const messagePromise =
        trimmedMessage.length > 0
          ? db.chatMessage.create({
              data: {
                sessionId: resolvedSessionId,
                role: 'user',
                content: trimmedMessage,
              },
            })
          : Promise.resolve();
      await Promise.all([updatePromise, messagePromise]);
    }

    invalidateUserSessionCaches(userId);
    return resolvedSessionId;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Failed to ensure chat session or persist user turn:', message);
    return undefined;
  }
}

export async function deleteChatSessionForUser(
  userId: string,
  sessionId: string,
  db: ChatDeleteClient = prisma
): Promise<{ deleted: boolean }> {
  const trimmedId = sessionId.trim();
  if (!trimmedId) {
    return { deleted: false };
  }

  const result = await db.chatSession.deleteMany({
    where: {
      id: trimmedId,
      userId,
    },
  });

  if (result.count > 0) {
    invalidateUserSessionCaches(userId);
    return { deleted: true };
  }

  return { deleted: false };
}

export async function persistAssistantMessage(
  sessionId: string | undefined,
  text: string,
  toolCalls?: unknown,
  userId?: string
) {
  if (!sessionId) return null;
  try {
    const created = await prisma.chatMessage.create({
      data: {
        sessionId,
        role: 'assistant',
        content: text,
        toolCalls: toolCalls ? JSON.parse(JSON.stringify(toolCalls)) : undefined,
      },
    });
    if (userId) {
      invalidateUserSessionCaches(userId);
    }
    return created;
  } catch (e) {
    console.error('Failed to persist chat turn:', e);
    return null;
  }
}
