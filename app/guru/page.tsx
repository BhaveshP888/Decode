"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import {
  ChatCircleDots,
  Check,
  ClockCounterClockwise,
  Flask,
  List,
  PaperPlaneRight,
  Pill,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Sparkle,
  Stop,
  Trash,
  Warning,
  X,
} from "@phosphor-icons/react";

import Navbar from "@/components/navbar";
import {
  GuruMessageList,
  MEDICAL_ADVISORY_DISCLAIMER,
} from "@/components/guru-chat-drawer";

interface StoredChatMessage {
  id: string;
  role: string;
  content: string;
  createdAt: string;
}

interface StoredChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount?: number;
  messages?: StoredChatMessage[];
}

interface QuickPromptGroup {
  category: string;
  accent: string;
  icon: "nutrition" | "safety" | "pharma";
  prompts: string[];
}

const QUICK_PROMPT_GROUPS: QuickPromptGroup[] = [
  {
    category: "Nutrition & Additives",
    accent: "text-emerald-400 border-emerald-500/20 bg-emerald-500/10",
    icon: "nutrition",
    prompts: [
      "What do EFSA and FDA safety reviews say about Sodium Benzoate (E211)?",
      "Review my recent 30-day scan history and highlight repeated additives.",
      "Find cleaner cereal swaps without artificial dyes or BHT.",
    ],
  },
  {
    category: "Ingredient Safety & Allergens",
    accent: "text-sky-400 border-sky-500/20 bg-sky-500/10",
    icon: "safety",
    prompts: [
      "Check whether whey protein isolate, soy lecithin, and maltodextrin conflict with my profile.",
      "What hidden tree nut or dairy derivatives commonly appear on snack labels?",
    ],
  },
  {
    category: "Food-Drug Interactions",
    accent: "text-amber-300 border-amber-500/25 bg-amber-500/10",
    icon: "pharma",
    prompts: [
      "How does grapefruit juice interact with statin medications like atorvastatin?",
      "Explain how vitamin K-rich leafy greens interact with warfarin therapy.",
      "What inactive pill ingredients should lactose-intolerant people watch out for?",
    ],
  },
];

function mapStoredMessagesToUIMessages(stored: StoredChatMessage[]): UIMessage[] {
  return stored.map((item) => ({
    id: item.id,
    role: item.role === "assistant" ? "assistant" : "user",
    parts: [{ type: "text", text: item.content }],
  }));
}

function formatSessionDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function HealthGuruPage() {
  const [sessions, setSessions] = useState<StoredChatSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [loadingSessionId, setLoadingSessionId] = useState<string | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string | undefined>(undefined);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string>("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const sessionMessagesCacheRef = useRef<Map<string, UIMessage[]>>(new Map());
  const activeSessionIdRef = useRef<string | undefined>(undefined);

  const transport = useMemo(() => {
    const fetchWithSession: typeof fetch = Object.assign(
      async (input: URL | RequestInfo, init?: RequestInit) => {
        const response = await globalThis.fetch(input, init);
        const headerSessionId = response.headers.get("X-Chat-Session-Id");
        if (headerSessionId) {
          setActiveSessionId(headerSessionId);
        }
        return response;
      },
      { preconnect: globalThis.fetch.preconnect }
    );

    return new DefaultChatTransport({
      api: "/api/chat/guru",
      fetch: fetchWithSession,
    });
  }, []);

  const refreshSessions = async () => {
    try {
      const res = await fetch("/api/chat/guru?mode=summary");
      if (!res.ok) return;
      const data = (await res.json()) as { sessions?: StoredChatSession[] };
      if (Array.isArray(data.sessions)) {
        setSessions(data.sessions);
      }
    } catch {
      // Non-fatal
    }
  };

  const { messages, setMessages, sendMessage, status, error, stop, clearError } = useChat({
    transport,
    onFinish: () => {
      void refreshSessions();
    },
  });

  const isStreaming = status === "submitted" || status === "streaming";

  useEffect(() => {
    activeSessionIdRef.current = activeSessionId;
    if (!isStreaming && activeSessionId && messages.length > 0) {
      sessionMessagesCacheRef.current.set(activeSessionId, messages);
    }
  }, [activeSessionId, isStreaming, messages]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSessions() {
      try {
        const res = await fetch("/api/chat/guru?mode=summary", { signal: controller.signal });
        if (!res.ok) return;
        const data = (await res.json()) as { sessions?: StoredChatSession[] };
        if (Array.isArray(data.sessions)) {
          setSessions(data.sessions);
        }
      } catch {
        // Non-fatal: allow starting fresh consultations even if unauthenticated or offline
      } finally {
        setSessionsLoading(false);
      }
    }

    loadSessions();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: isStreaming ? "auto" : "smooth",
    });
  }, [messages.length, isStreaming]);

  const handleSelectSession = async (session: StoredChatSession) => {
    clearError();
    setDeleteError("");
    setConfirmDeleteId(null);
    setActiveSessionId(session.id);
    setSidebarOpen(false);

    const cached = sessionMessagesCacheRef.current.get(session.id);
    if (cached) {
      setMessages(cached);
      return;
    }

    if (Array.isArray(session.messages) && session.messages.length > 0) {
      const mapped = mapStoredMessagesToUIMessages(session.messages);
      sessionMessagesCacheRef.current.set(session.id, mapped);
      setMessages(mapped);
      return;
    }

    setLoadingSessionId(session.id);
    try {
      const res = await fetch(`/api/chat/guru?sessionId=${encodeURIComponent(session.id)}`);
      if (!res.ok) return;
      const data = (await res.json()) as { session?: StoredChatSession };
      const loadedMessages = data.session?.messages ?? [];
      const mapped = mapStoredMessagesToUIMessages(loadedMessages);
      sessionMessagesCacheRef.current.set(session.id, mapped);
      if (activeSessionIdRef.current === session.id) {
        setMessages(mapped);
      }
    } catch {
      // Non-fatal
    } finally {
      setLoadingSessionId((prev) => (prev === session.id ? null : prev));
    }
  };

  const handleNewConsultation = () => {
    clearError();
    setDeleteError("");
    setConfirmDeleteId(null);
    setActiveSessionId(undefined);
    setMessages([]);
    setInputValue("");
    setSidebarOpen(false);
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (deletingId) return;
    setDeletingId(sessionId);
    setDeleteError("");

    try {
      const res = await fetch(
        `/api/chat/guru?sessionId=${encodeURIComponent(sessionId)}`,
        { method: "DELETE" }
      );

      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || "Unable to delete consultation.");
      }

      sessionMessagesCacheRef.current.delete(sessionId);
      setSessions((prev) => prev.filter((item) => item.id !== sessionId));
      setConfirmDeleteId(null);

      if (activeSessionId === sessionId) {
        setActiveSessionId(undefined);
        setMessages([]);
      }
    } catch (err: unknown) {
      setDeleteError(
        err instanceof Error ? err.message : "Failed to delete consultation."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleDispatchPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isStreaming) return;
    clearError();
    setConfirmDeleteId(null);
    setInputValue("");
    await sendMessage(
      { text: trimmed },
      {
        body: activeSessionId ? { sessionId: activeSessionId } : undefined,
      }
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await handleDispatchPrompt(inputValue);
  };

  const handleKeyDown = async (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      await handleDispatchPrompt(inputValue);
    }
  };

  const renderGroupIcon = (icon: QuickPromptGroup["icon"]) => {
    switch (icon) {
      case "nutrition":
        return <Flask size={13} weight="fill" aria-hidden="true" />;
      case "safety":
        return <ShieldCheck size={13} weight="fill" aria-hidden="true" />;
      case "pharma":
        return <Pill size={13} weight="fill" aria-hidden="true" />;
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#080a09]/80">
      <div className="p-4 border-b border-[#f4f1ea]/[0.08] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9ca39b]">
          <ClockCounterClockwise size={15} className="text-emerald-400" aria-hidden="true" />
          <span>Consultations</span>
        </div>

        <button
          type="button"
          onClick={handleNewConsultation}
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 hover:bg-emerald-500/25 px-2.5 h-8 text-[11px] font-semibold text-emerald-300 transition-colors duration-150 cursor-pointer"
        >
          <Plus size={12} weight="bold" aria-hidden="true" />
          <span>New</span>
        </button>
      </div>

      {deleteError && (
        <div className="mx-3 mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-300">
          {deleteError}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
        {sessionsLoading ? (
          <div className="space-y-2 p-2">
            <div className="h-12 rounded-xl bg-[#101311] animate-pulse" />
            <div className="h-12 rounded-xl bg-[#101311]/70 animate-pulse" />
          </div>
        ) : sessions.length === 0 ? (
          <div className="rounded-xl border border-[#f4f1ea]/[0.07] bg-[#101311]/70 p-4 text-center space-y-1.5">
            <ChatCircleDots size={20} className="text-[#6b736b] mx-auto" />
            <p className="text-xs font-medium text-[#9ca39b]">No saved threads yet</p>
            <p className="text-[11px] text-[#6b736b] leading-relaxed">
              Your toxicology, allergen, and medication consultations appear here.
            </p>
          </div>
        ) : (
          sessions.map((session) => {
            const isActive = activeSessionId === session.id;
            const isConfirming = confirmDeleteId === session.id;
            const isDeleting = deletingId === session.id;

            return (
              <div
                key={session.id}
                className={`group relative flex items-center gap-1.5 rounded-xl border px-3 py-2.5 transition-colors duration-150 ${
                  isActive
                    ? "border-emerald-500/40 bg-emerald-500/12 text-[#f4f1ea]"
                    : "border-transparent bg-[#101311]/80 hover:bg-[#161b18] hover:border-[#f4f1ea]/[0.08] text-[#9ca39b]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => void handleSelectSession(session)}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <p className="text-xs font-semibold truncate">{session.title}</p>
                  <div className="flex items-center justify-between gap-2 mt-1 text-[10px] text-zinc-500">
                    <span>
                      {(() => {
                        const msgCount =
                          session.messageCount ?? session.messages?.length ?? 0;
                        return `${msgCount} ${msgCount === 1 ? "message" : "messages"}`;
                      })()}
                    </span>
                    <span>
                      {loadingSessionId === session.id
                        ? "Loading…"
                        : formatSessionDate(session.updatedAt)}
                    </span>
                  </div>
                </button>

                {isConfirming ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleDeleteSession(session.id)}
                      disabled={isDeleting}
                      aria-label={`Confirm delete ${session.title}`}
                      className="w-7 h-7 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isDeleting ? (
                        <span className="w-3 h-3 border border-rose-300 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Check size={13} weight="bold" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      disabled={isDeleting}
                      aria-label="Cancel delete"
                      className="w-7 h-7 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-zinc-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <X size={13} weight="bold" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(session.id)}
                    aria-label={`Delete consultation ${session.title}`}
                    title="Delete chat"
                    className="w-7 h-7 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 flex items-center justify-center transition-all duration-150 shrink-0 cursor-pointer"
                  >
                    <Trash size={14} />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      <div className="p-3 border-t border-[#f4f1ea]/[0.08]">
        <Link
          href="/profile"
          className="flex items-center gap-2 rounded-xl px-3 h-10 text-xs font-medium text-[#9ca39b] hover:text-[#f4f1ea] hover:bg-[#161b18] transition-colors duration-150"
        >
          <SlidersHorizontal size={14} aria-hidden="true" />
          <span>Health Profile &amp; Allergens</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="h-[100dvh] bg-[#080a09] text-[#f4f1ea] font-sans selection:bg-emerald-500/25 flex flex-col overflow-hidden">
      <Navbar />

      {/* Mobile Consultations Bar */}
      <div className="lg:hidden shrink-0 border-b border-[#f4f1ea]/[0.07] bg-[#101311] px-4 py-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setSidebarOpen((prev) => !prev)}
          aria-label="Toggle thread history"
          className="inline-flex items-center gap-2 rounded-xl border border-[#f4f1ea]/10 bg-[#080a09] px-3 h-9 text-xs font-medium text-[#f4f1ea] cursor-pointer transition-colors"
        >
          {sidebarOpen ? <X size={14} /> : <List size={14} />}
          <span>Consultations ({sessions.length})</span>
        </button>

        <button
          type="button"
          onClick={handleNewConsultation}
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 hover:bg-emerald-500/25 px-3 h-9 text-[11px] font-semibold text-emerald-300 transition-colors cursor-pointer"
        >
          <Plus size={12} weight="bold" aria-hidden="true" />
          <span>New Chat</span>
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-72 shrink-0 border-r border-[#f4f1ea]/[0.08] bg-[#101311]/45">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer Sidebar */}
        {sidebarOpen && (
          <div className="fixed inset-0 top-16 z-40 lg:hidden flex">
            <aside className="w-72 max-w-[82vw] bg-[#080a09] border-r border-[#f4f1ea]/10 shadow-2xl">
              {sidebarContent}
            </aside>
            <button
              type="button"
              aria-label="Close thread history overlay"
              onClick={() => setSidebarOpen(false)}
              className="flex-1 bg-black/60 backdrop-blur-sm"
            />
          </div>
        )}

        {/* Chat Consultation Column */}
        <main className="flex-1 flex flex-col min-w-0 bg-[#080a09] bg-assay-grid">
          <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 sm:py-8">
            <div className="max-w-3xl mx-auto">
              {messages.length === 0 ? (
                <div className="space-y-6 py-2 sm:py-4">
                  <div className="space-y-3 text-center max-w-xl mx-auto">
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] font-semibold text-emerald-400">
                      <Sparkle size={12} weight="fill" aria-hidden="true" />
                      <span>Personal Toxicology &amp; Wellness Advisor</span>
                    </div>
                    <h1 className="font-serif text-4xl sm:text-5xl tracking-tight text-[#f4f1ea] leading-[1.04]">
                      Ask anything about what you <span className="italic text-emerald-400">consume.</span>
                    </h1>
                    <p className="text-xs sm:text-sm text-[#9ca39b] leading-relaxed">
                      Health Guru checks EFSA &amp; FDA safety reviews, your saved
                      allergy profile, recent scans, and food-drug interactions.
                    </p>
                  </div>

                  {/* Quick-Prompt Chips Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {QUICK_PROMPT_GROUPS.map((group) => (
                      <section
                        key={group.category}
                        className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] p-4 space-y-3"
                      >
                        <div
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${group.accent}`}
                        >
                          {renderGroupIcon(group.icon)}
                          <span>{group.category}</span>
                        </div>

                        <div className="space-y-2">
                          {group.prompts.map((prompt) => (
                            <button
                              key={prompt}
                              type="button"
                              onClick={() => handleDispatchPrompt(prompt)}
                              className="w-full text-left rounded-xl border border-[#f4f1ea]/[0.07] bg-[#080a09] hover:bg-[#161b18] hover:border-emerald-500/35 px-3 py-2.5 text-xs text-[#9ca39b] hover:text-[#f4f1ea] leading-relaxed transition-colors duration-150 cursor-pointer"
                            >
                              {prompt}
                            </button>
                          ))}
                        </div>
                      </section>
                    ))}
                  </div>
                </div>
              ) : (
                <GuruMessageList messages={messages} isStreaming={isStreaming} />
              )}

              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300 flex items-start gap-2.5"
                >
                  <Warning size={16} weight="fill" className="text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold text-rose-200">Consultation request failed</p>
                    <p>{error.message || "Please sign in and try again."}</p>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Persistent Bottom Composer */}
          <div className="shrink-0 border-t border-[#f4f1ea]/[0.08] bg-[#101311]/95 backdrop-blur-md px-4 sm:px-8 py-3.5">
            <div className="max-w-3xl mx-auto space-y-2">
              <form
                onSubmit={handleSubmit}
                className="flex items-center gap-2 rounded-2xl border border-[#f4f1ea]/[0.1] bg-[#080a09] p-1.5 pl-4 focus-within:border-emerald-500/45 focus-within:ring-1 focus-within:ring-emerald-500/20 transition-colors"
              >
                <textarea
                  rows={1}
                  value={inputValue}
                  onChange={(event) => setInputValue(event.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask about additives, allergens, swaps, or drug interactions..."
                  aria-label="Ask Decode Health Guru"
                  className="flex-1 min-h-[40px] max-h-32 [field-sizing:content] resize-none overflow-y-auto no-scrollbar bg-transparent py-2 text-sm leading-5 text-[#f4f1ea] placeholder:text-[#6b736b] placeholder:truncate focus:outline-none focus-visible:outline-none"
                />

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={() => stop()}
                    aria-label="Stop generating"
                    className="h-10 w-10 rounded-xl bg-[#161b18] hover:bg-[#1e2521] border border-[#f4f1ea]/10 text-[#f4f1ea] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <Stop size={17} weight="fill" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!inputValue.trim()}
                    aria-label="Send message"
                    className="h-10 w-10 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-[#080a09] flex items-center justify-center shrink-0 transition-colors cursor-pointer shadow-[0_0_20px_-6px_rgba(52,211,153,0.45)]"
                  >
                    <PaperPlaneRight size={18} weight="fill" />
                  </button>
                )}
              </form>

              <p className="text-[11px] text-[#6b736b] text-center">
                {MEDICAL_ADVISORY_DISCLAIMER}
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
