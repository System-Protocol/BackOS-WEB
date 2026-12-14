"use client";

import { useMemo, useState } from "react";
import { messagesApi } from "@/lib/api";
import { useAuth } from "@/lib/auth/AuthContext";
import { useApiData } from "@/lib/hooks/useApiData";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { SearchInput } from "@/components/ui/SearchInput";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConversationThread } from "@/components/messaging/ConversationThread";
import { NewDirectMessageModal } from "@/components/messaging/NewDirectMessageModal";
import { cn } from "@/lib/utils/cn";
import { formatRelativeToNow } from "@/lib/utils/format";
import type { Conversation } from "@/types";

type ConversationView = "all" | "direct" | "channels";

const VIEW_OPTIONS: { id: ConversationView; label: string }[] = [
  { id: "all", label: "All" },
  { id: "direct", label: "Direct" },
  { id: "channels", label: "Platform channels" },
];

function conversationLabel(conv: Conversation, currentUserId?: string): string {
  if (conv.type === "PLATFORM_CHANNEL") return conv.platform ? conv.platform.name : "Platform channel";
  const other = conv.participants?.find((p) => p.userId !== currentUserId)?.user;
  return other ? `${other.firstName} ${other.lastName}` : "Direct message";
}

function ConversationRow({
  conv,
  isSelected,
  onSelect,
  currentUserId,
}: {
  conv: Conversation;
  isSelected: boolean;
  onSelect: () => void;
  currentUserId?: string;
}) {
  const lastMessage = conv.messages?.[0];
  const preview = lastMessage
    ? lastMessage.isDeletedForEveryone
      ? "This message was deleted"
      : lastMessage.content
    : null;

  return (
    <button
      onClick={onSelect}
      className={cn(
        "flex w-full items-center justify-between gap-2 border-b border-border-subtle px-4 py-3 text-left transition-colors",
        isSelected ? "bg-accent-muted" : "hover:bg-surface-hover",
      )}
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-text-primary">{conversationLabel(conv, currentUserId)}</p>
        {preview && <p className="truncate text-xs italic text-text-muted">{preview}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {lastMessage && <span className="text-[10px] text-text-muted">{formatRelativeToNow(lastMessage.createdAt)}</span>}
        {conv.unreadCount > 0 && <Badge tone="accent">{conv.unreadCount}</Badge>}
      </div>
    </button>
  );
}

export default function MessagesPage() {
  const { jwt } = useAuth();
  const { data: conversations, isLoading, error, refetch } = useApiData(() => messagesApi.listConversations(), []);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  // Which section(s) to show: both were always rendered together before, which made it hard
  // to tell "someone is messaging me personally" apart from "a platform channel has activity"
  // at a glance when one list was long. This lets the user narrow to just one at a time.
  const [view, setView] = useState<ConversationView>("all");

  const handleSendNew = async (userId: string, content: string) => {
    setSendError(null);
    setIsSending(true);
    try {
      const message = await messagesApi.sendDirect(userId, content);
      await refetch();
      setSelectedId(message.conversationId);
      setModalOpen(false);
    } catch (err) {
      setSendError(getErrorMessage(err));
    } finally {
      setIsSending(false);
    }
  };

  // WHY SPLIT: direct 1-on-1 conversations and platform channel discussions serve very
  // different purposes and audiences - mixing them in one flat list made it hard to tell
  // "someone is messaging me personally" apart from "a platform's team channel has activity".
  // Grouping them into two clearly-labelled sections (and letting `view` hide either one
  // entirely) keeps that distinction visible at a glance, without needing a second page.
  const { directs, channels } = useMemo(() => {
    const list = conversations ?? [];
    const q = query.trim().toLowerCase();
    const matches = (conv: Conversation) => !q || conversationLabel(conv, jwt?.userId).toLowerCase().includes(q);
    return {
      directs: view === "channels" ? [] : list.filter((c) => c.type === "DIRECT" && matches(c)),
      channels: view === "direct" ? [] : list.filter((c) => c.type === "PLATFORM_CHANNEL" && matches(c)),
    };
  }, [conversations, query, jwt?.userId, view]);

  return (
    <div>
      <PageHeader
        title="Messages"
        description="Direct messages and your platform channels — use the toggle to view them separately."
        action={<Button size="sm" onClick={() => setModalOpen(true)}>New message</Button>}
        search={
          conversations && conversations.length > 0 ? (
            <SearchInput value={query} onChange={setQuery} placeholder="Search conversations…" />
          ) : undefined
        }
      />

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : error ? (
        <Alert variant="error">{error}</Alert>
      ) : !conversations || conversations.length === 0 ? (
        <EmptyState
          title="No conversations yet"
          description="Start a conversation with someone."
          action={<Button size="sm" onClick={() => setModalOpen(true)}>New message</Button>}
        />
      ) : (
        <div className="flex h-[600px] overflow-hidden rounded-lg border border-border-subtle bg-surface">
          <div className="flex w-72 shrink-0 flex-col overflow-y-auto border-r border-border-subtle">
            <div className="sticky top-0 z-10 flex gap-1 border-b border-border-subtle bg-surface p-2">
              {VIEW_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setView(opt.id)}
                  className={cn(
                    "flex-1 rounded px-2 py-1 text-[11px] font-medium transition-colors",
                    view === opt.id ? "bg-accent text-white" : "text-text-muted hover:bg-surface-hover hover:text-text-primary",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {view !== "channels" && (
              <>
                <p className="sticky top-9 bg-surface px-4 pt-3 pb-1 text-[11px] font-medium tracking-wide text-text-muted uppercase">
                  Direct messages
                </p>
                {directs.length === 0 ? (
                  <p className="px-4 pb-3 text-xs text-text-muted">No direct messages{query ? " match your search" : ""}.</p>
                ) : (
                  directs.map((conv) => (
                    <ConversationRow
                      key={conv.id}
                      conv={conv}
                      isSelected={selectedId === conv.id}
                      onSelect={() => setSelectedId(conv.id)}
                      currentUserId={jwt?.userId}
                    />
                  ))
                )}
              </>
            )}

            {view !== "direct" && (
              <>
                <p className="sticky top-9 bg-surface px-4 pt-4 pb-1 text-[11px] font-medium tracking-wide text-text-muted uppercase">
                  Platform channels
                </p>
                {channels.length === 0 ? (
                  <p className="px-4 pb-3 text-xs text-text-muted">No channel activity{query ? " matches your search" : ""}.</p>
                ) : (
                  channels.map((conv) => (
                    <ConversationRow
                      key={conv.id}
                      conv={conv}
                      isSelected={selectedId === conv.id}
                      onSelect={() => setSelectedId(conv.id)}
                      currentUserId={jwt?.userId}
                    />
                  ))
                )}
              </>
            )}
          </div>

          <div className="flex-1">
            {selectedId ? (
              <ConversationThread key={selectedId} conversationId={selectedId} />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-text-muted">
                Select a conversation
              </div>
            )}
          </div>
        </div>
      )}

      <NewDirectMessageModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSend={handleSendNew}
        isSubmitting={isSending}
        error={sendError}
      />
    </div>
  );
}
