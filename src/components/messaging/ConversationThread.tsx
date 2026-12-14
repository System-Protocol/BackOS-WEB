"use client";

import { useEffect, useRef, useState } from "react";
import { messagesApi } from "@/lib/api";
import { useAuth } from "@/lib/auth/AuthContext";
import { useUnreadCount } from "@/lib/messaging/UnreadCountContext";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { initialsOf, formatDateTime } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import type { Message } from "@/types";

const POLL_INTERVAL_MS = 4000;

export function ConversationThread({ conversationId }: { conversationId: string }) {
  const { jwt } = useAuth();
  const { refresh: refreshUnreadCount } = useUnreadCount();

  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [replyTarget, setReplyTarget] = useState<Message | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deletePending, setDeletePending] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const data = await messagesApi.getMessages(conversationId);
      setMessages(data);
      setError(null);
      refreshUnreadCount();
    } catch (err) {
      if (!silent) setError(getErrorMessage(err));
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    pollRef.current = setInterval(() => void load(true), POLL_INTERVAL_MS);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setIsSending(true);
    try {
      await messagesApi.sendToConversation(conversationId, draft.trim(), replyTarget?.id);
      setDraft("");
      setReplyTarget(null);
      await load(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSending(false);
    }
  };

  const handleDelete = async (messageId: string, scope: "me" | "everyone") => {
    setOpenMenuId(null);
    setDeletePending(messageId);
    try {
      await messagesApi.deleteMessage(messageId, scope);
      await load(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setDeletePending(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {error && (
        <div className="p-3">
          <Alert variant="error">{error}</Alert>
        </div>
      )}

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <p className="py-10 text-center text-sm text-text-muted">No messages yet. Say hello.</p>
        )}
        {messages.map((msg) => {
          const isMine = msg.senderId === jwt?.userId;
          const isMenuOpen = openMenuId === msg.id;
          const isDeleting = deletePending === msg.id;

          return (
            <div key={msg.id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
              <div className={`group flex max-w-[75%] gap-2 ${isMine ? "flex-row-reverse" : "flex-row"}`}>
                {!isMine && msg.sender && (
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-muted text-[10px] font-semibold text-indigo-200">
                    {initialsOf(msg.sender.firstName, msg.sender.lastName)}
                  </div>
                )}
                <div className="min-w-0">
                  {!isMine && msg.sender && (
                    <p className="mb-0.5 text-xs text-text-muted">
                      {msg.sender.firstName} {msg.sender.lastName}
                    </p>
                  )}

                  {msg.isDeletedForEveryone ? (
                    <div className="rounded-2xl border border-dashed border-border-default px-3.5 py-2 text-sm italic text-text-muted">
                      This message was deleted
                    </div>
                  ) : (
                    <div className="relative">
                      <div
                        className={cn(
                          "rounded-2xl px-3.5 py-2 text-sm",
                          isMine ? "bg-accent text-white" : "bg-surface-raised text-text-primary",
                        )}
                      >
                        {msg.replyTo && (
                          <div
                            className={cn(
                              "mb-1.5 rounded-lg border-l-2 px-2 py-1 text-xs",
                              isMine
                                ? "border-white/40 bg-white/10 text-white/80"
                                : "border-accent bg-background/40 text-text-muted",
                            )}
                          >
                            <p className="font-medium">
                              {msg.replyTo.sender.firstName} {msg.replyTo.sender.lastName}
                            </p>
                            <p className="truncate">
                              {msg.replyTo.isDeletedForEveryone ? "Message deleted" : msg.replyTo.content}
                            </p>
                          </div>
                        )}
                        {msg.content}
                      </div>

                      {/* Hover actions: reply always available; delete-for-everyone only for own messages. */}
                      <div
                        className={cn(
                          "absolute top-0 flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100",
                          isMine ? "-left-16" : "-right-16",
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => setReplyTarget(msg)}
                          className="rounded p-1 text-xs text-text-muted hover:bg-surface-hover hover:text-text-primary"
                          aria-label="Reply"
                          title="Reply"
                        >
                          ↩
                        </button>
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setOpenMenuId(isMenuOpen ? null : msg.id)}
                            className="rounded p-1 text-xs text-text-muted hover:bg-surface-hover hover:text-text-primary"
                            aria-label="More actions"
                            disabled={isDeleting}
                          >
                            {isDeleting ? "…" : "⋯"}
                          </button>
                          {isMenuOpen && (
                            <div
                              className={cn(
                                "absolute top-6 z-10 w-40 rounded-md border border-border-default bg-surface-raised py-1 shadow-lg",
                                isMine ? "right-0" : "left-0",
                              )}
                            >
                              <button
                                type="button"
                                onClick={() => handleDelete(msg.id, "me")}
                                className="block w-full px-3 py-1.5 text-left text-xs text-text-secondary hover:bg-surface-hover"
                              >
                                Delete for me
                              </button>
                              {isMine && (
                                <button
                                  type="button"
                                  onClick={() => handleDelete(msg.id, "everyone")}
                                  className="block w-full px-3 py-1.5 text-left text-xs text-danger hover:bg-surface-hover"
                                >
                                  Delete for everyone
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  <p className={`mt-0.5 text-[10px] text-text-muted ${isMine ? "text-right" : ""}`}>
                    {formatDateTime(msg.createdAt)}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSend} className="flex flex-col gap-2 border-t border-border-subtle p-3">
        {replyTarget && (
          <div className="flex items-center justify-between gap-2 rounded-md border border-border-default bg-surface-raised px-3 py-1.5 text-xs">
            <div className="min-w-0">
              <span className="text-text-muted">Replying to </span>
              <span className="font-medium text-text-secondary">
                {replyTarget.sender ? `${replyTarget.sender.firstName} ${replyTarget.sender.lastName}` : "message"}
              </span>
              <p className="truncate text-text-muted">{replyTarget.content}</p>
            </div>
            <button
              type="button"
              onClick={() => setReplyTarget(null)}
              className="shrink-0 rounded p-1 text-text-muted hover:text-text-primary"
              aria-label="Cancel reply"
            >
              ✕
            </button>
          </div>
        )}
        <div className="flex gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Write a message…"
            className="h-10 flex-1 rounded-md border border-border-default bg-surface px-3 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent"
          />
          <Button type="submit" size="sm" isLoading={isSending} disabled={!draft.trim()}>
            Send
          </Button>
        </div>
      </form>
    </div>
  );
}
