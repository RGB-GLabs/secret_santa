import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Gift,
  Lock,
  MessageCircle,
  Send,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { GroupTabs } from "@/components/groups/GroupTabs";
import { GroupAvatar } from "@/components/groups/GroupAvatar";
import {
  Skeleton,
  SkeletonRegion,
} from "@/components/ui/Skeleton";
import {
  GIVER_SUGGESTED_QUESTIONS,
  RECIPIENT_SUGGESTED_QUESTIONS,
} from "@/types/message";
import { useAuthStore } from "@/stores/authStore";
import { useGroupStore } from "@/stores/groupStore";
import { useChatStore } from "@/stores/chatStore";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function Chat() {
  const { groupId } = useParams<{ groupId?: string }>();
  const user = useAuthStore((s) => s.user);
  const groups = useGroupStore((s) => s.groups);
  const threads = useChatStore((s) => s.threads);
  const threadsLoading = useChatStore((s) => s.loading);
  const messagesLoadingThreadId = useChatStore((s) => s.messagesLoadingThreadId);
  const typingThreadId = useChatStore((s) => s.typingThreadId);
  const refresh = useChatStore((s) => s.refresh);
  const loadThreadMessages = useChatStore((s) => s.loadThreadMessages);
  const sendMessage = useChatStore((s) => s.sendMessage);
  const markThreadRead = useChatStore((s) => s.markThreadRead);
  const emitTyping = useChatStore((s) => s.emitTyping);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const typingTimerRef = useRef<number | null>(null);

  const activeGroup = groupId
    ? groups.find((g) => g.id === groupId) ?? null
    : null;
  const isAdmin = !!(activeGroup && user && activeGroup.ownerId === user.id);

  useEffect(() => {
    void refresh(groupId);
  }, [groupId, refresh]);

  const activeThread = useMemo(() => {
    if (threads.length === 0) return null;
    if (selectedId) {
      const found = threads.find((t) => t.threadId === selectedId);
      if (found) return found;
    }
    return threads[0];
  }, [threads, selectedId]);

  useEffect(() => {
    if (!activeThread) return;
    void loadThreadMessages(activeThread.threadId, groupId);
  }, [activeThread?.threadId, groupId, loadThreadMessages]);

  useEffect(() => {
    if (activeThread && activeThread.unreadCount > 0) {
      void markThreadRead(activeThread.threadId, groupId);
    }
  }, [activeThread?.threadId, activeThread?.unreadCount, groupId, markThreadRead]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) {
        window.clearTimeout(typingTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeThread?.messages.length, typingThreadId]);

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!activeThread) return;
    const hasText = value.trim().length > 0;
    emitTyping(activeThread.threadId, hasText);
    if (typingTimerRef.current) {
      window.clearTimeout(typingTimerRef.current);
    }
    if (hasText) {
      typingTimerRef.current = window.setTimeout(() => {
        emitTyping(activeThread.threadId, false);
      }, 1500);
    }
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeThread || !draft.trim() || sending) return;
    const text = draft.trim();
    setDraft("");
    setSending(true);
    try {
      await sendMessage(activeThread.threadId, text, groupId);
    } finally {
      setSending(false);
    }
  };

  const handleQuickQuestion = async (question: string) => {
    if (!activeThread || sending) return;
    setSending(true);
    try {
      await sendMessage(activeThread.threadId, question, groupId);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      {activeGroup && (
        <Link
          to={`/groups/${activeGroup.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-charcoal-soft transition-colors hover:text-wine"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back to {activeGroup.name}
        </Link>
      )}

      <PageHeader
        title="Anonymous chat"
        subtitle="Ask gift questions or send hints without ever revealing who your Secret Santa is."
      />

      {activeGroup && <GroupTabs isAdmin={isAdmin} />}

      {threadsLoading && threads.length === 0 ? (
        <ChatSkeleton />
      ) : threads.length === 0 ? (
        <EmptyState
          icon={<MessageCircle size={24} />}
          title="No anonymous chats yet"
          description="Anonymous conversations unlock once a group completes its Secret Santa draw."
          action={
            <Link
              to="/groups"
              className="inline-flex h-10 items-center rounded-xl bg-wine px-5 text-sm font-medium text-cream shadow-soft hover:bg-wine-dark"
            >
              Browse my groups
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Conversation list */}
          <aside
            aria-label="Anonymous conversations"
            className="rounded-2xl border border-beige-dark/60 bg-white/70 p-3 shadow-soft lg:col-span-4"
          >
            <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-charcoal-soft">
              Conversations ({threads.length})
            </p>
            <div className="mt-1 flex gap-2 overflow-x-auto pb-1 lg:mt-2 lg:block lg:space-y-2 lg:overflow-visible lg:pb-0">
              {threads.map((thread) => {
                const selected = activeThread?.threadId === thread.threadId;
                return (
                  <button
                    key={`${thread.threadId}-${thread.viewerRole}`}
                    type="button"
                    onClick={() => setSelectedId(thread.threadId)}
                    className={cn(
                      "flex w-64 shrink-0 items-start gap-3 rounded-xl border p-3 text-left transition-colors sm:w-72 lg:w-full lg:p-3.5",
                      selected
                        ? "border-wine/40 bg-wine/5"
                        : "border-beige-dark/40 hover:bg-beige/40 lg:border-transparent"
                    )}
                  >
                    <span
                      className="h-10 w-10 shrink-0 overflow-hidden rounded-xl"
                      aria-hidden="true"
                    >
                      <GroupAvatar
                        avatar={
                          thread.viewerRole === "recipient"
                            ? "santa"
                            : groups.find((g) => g.id === thread.groupId)?.avatar ??
                              thread.groupAvatar
                        }
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-charcoal">
                          {thread.peerLabel}
                        </p>
                        {thread.unreadCount > 0 && (
                          <span className="rounded-full bg-wine px-2 py-0.5 text-[11px] font-semibold text-cream">
                            {thread.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-charcoal-soft">
                        {thread.groupName} ·{" "}
                        {thread.viewerRole === "recipient"
                          ? "From your Santa"
                          : "To your match"}
                      </p>
                      {thread.lastMessage && (
                        <p className="mt-1 truncate text-xs text-charcoal-faint">
                          {thread.lastMessage.body}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Active chat pane */}
          {activeThread && (
            <section
              aria-label="Conversation window"
              className="flex h-[calc(100dvh-16rem)] min-h-[420px] max-h-[680px] flex-col overflow-hidden rounded-2xl border border-beige-dark/70 bg-white/80 shadow-card lg:col-span-8 lg:h-[620px]"
            >
              {/* Header */}
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-beige-dark/60 bg-cream/70 px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-wine text-cream shadow-soft">
                    <Gift size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-lg font-semibold text-charcoal">
                        {activeThread.peerLabel}
                      </h2>
                      <Badge variant="forest">
                        <Lock size={11} aria-hidden="true" />
                        Anonymous
                      </Badge>
                    </div>
                    <p className="text-xs text-charcoal-soft">
                      {activeThread.subtitle}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-medium text-charcoal-faint">
                  {activeThread.groupName}
                </span>
              </header>

              {/* Messages */}
              <div className="flex-1 space-y-3 overflow-y-auto p-5">
                {messagesLoadingThreadId === activeThread.threadId ? (
                  <div className="space-y-4" aria-hidden="true">
                    <div className="flex justify-start">
                      <Skeleton className="h-16 w-2/3 max-w-xs rounded-2xl" />
                    </div>
                    <div className="flex justify-end">
                      <Skeleton className="h-12 w-1/2 max-w-[220px] rounded-2xl" />
                    </div>
                    <div className="flex justify-start">
                      <Skeleton className="h-20 w-3/5 max-w-sm rounded-2xl" />
                    </div>
                  </div>
                ) : activeThread.messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                    <Sparkles size={24} className="text-wine" aria-hidden="true" />
                    <p className="mt-3 text-sm font-medium text-charcoal">
                      Start the anonymous conversation
                    </p>
                    <p className="mt-1 max-w-sm text-xs text-charcoal-soft">
                      {activeThread.viewerRole === "recipient"
                        ? "Send a friendly note or gift hint to Your Secret Santa."
                        : `Ask ${activeThread.peerLabel} a question — they will only see "Your Secret Santa".`}
                    </p>
                  </div>
                ) : (
                  activeThread.messages.map((msg) => {
                    const isMine = msg.senderRole === activeThread.viewerRole;
                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={cn(
                          "flex flex-col",
                          isMine ? "items-end" : "items-start"
                        )}
                      >
                        <div
                          className={cn(
                            "max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-soft",
                            isMine
                              ? "rounded-br-sm bg-wine text-cream"
                              : "rounded-bl-sm border border-beige-dark/60 bg-cream text-charcoal"
                          )}
                        >
                          {msg.body}
                        </div>
                        <span className="mt-1 px-1 text-[11px] text-charcoal-faint">
                          {isMine
                            ? "You"
                            : activeThread.viewerRole === "recipient"
                              ? "Your Secret Santa"
                              : activeThread.peerLabel}{" "}
                          · {relativeTime(msg.createdAt)}
                        </span>
                      </motion.div>
                    );
                  })
                )}

                {typingThreadId === activeThread.threadId && (
                  <div className="flex items-center gap-2 text-xs text-charcoal-soft">
                    <span className="inline-flex gap-1 rounded-full border border-beige-dark/60 bg-cream px-3 py-1.5">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-wine" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-wine [animation-delay:0.15s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-wine [animation-delay:0.3s]" />
                    </span>
                    <span>
                      {activeThread.viewerRole === "recipient"
                        ? "Your Secret Santa is typing…"
                        : `${activeThread.peerLabel} is typing…`}
                    </span>
                  </div>
                )}
                <div ref={endRef} />
              </div>

              {/* Suggested questions */}
              <div className="border-t border-beige-dark/40 bg-cream/40 px-4 py-2.5">
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {(activeThread.viewerRole === "giver"
                    ? GIVER_SUGGESTED_QUESTIONS
                    : RECIPIENT_SUGGESTED_QUESTIONS
                  ).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleQuickQuestion(q)}
                      className="shrink-0 rounded-full border border-beige-dark bg-white px-3 py-1 text-xs font-medium text-charcoal-soft transition-colors hover:border-wine hover:text-wine"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {/* Message input */}
              <form
                onSubmit={handleSend}
                className="flex items-center gap-2.5 border-t border-beige-dark/60 bg-white p-4"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  placeholder={
                    activeThread.viewerRole === "recipient"
                      ? "Message Your Secret Santa anonymously…"
                      : `Ask ${activeThread.peerLabel} anonymously…`
                  }
                  className="h-11 flex-1 rounded-xl border border-beige-dark bg-cream/60 px-4 text-sm text-charcoal placeholder:text-charcoal-faint focus:border-wine focus:outline-none"
                />
                <Button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  loading={sending}
                  icon={<Send size={15} />}
                >
                  Send
                </Button>
              </form>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function ChatSkeleton() {
  return (
    <SkeletonRegion
      label="Loading conversations"
      className="grid gap-5 lg:grid-cols-12"
    >
      <aside className="rounded-2xl border border-beige-dark/60 bg-white/70 p-3 shadow-soft lg:col-span-4">
        <div className="px-2 py-1">
          <Skeleton className="h-3 w-32" />
        </div>
        <div className="mt-3 space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="flex items-start gap-3 rounded-xl border border-beige-dark/40 p-3.5"
            >
              <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
              <div className="w-full space-y-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      </aside>
      <section className="flex min-h-[420px] flex-col overflow-hidden rounded-2xl border border-beige-dark/70 bg-white/80 shadow-card lg:col-span-8 lg:h-[620px]">
        <div className="flex items-center gap-3 border-b border-beige-dark/60 bg-cream/70 px-5 py-4">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3 w-32" />
          </div>
        </div>
        <div className="flex-1 space-y-4 p-5">
          <div className="flex justify-start">
            <Skeleton className="h-16 w-2/3 max-w-xs rounded-2xl" />
          </div>
          <div className="flex justify-end">
            <Skeleton className="h-12 w-1/2 max-w-[220px] rounded-2xl" />
          </div>
          <div className="flex justify-start">
            <Skeleton className="h-20 w-3/5 max-w-sm rounded-2xl" />
          </div>
          <div className="flex justify-end">
            <Skeleton className="h-14 w-2/5 max-w-[200px] rounded-2xl" />
          </div>
        </div>
        <div className="flex items-center gap-2.5 border-t border-beige-dark/60 bg-white p-4">
          <Skeleton className="h-11 flex-1" />
          <Skeleton className="h-11 w-24 rounded-xl" />
        </div>
      </section>
    </SkeletonRegion>
  );
}
