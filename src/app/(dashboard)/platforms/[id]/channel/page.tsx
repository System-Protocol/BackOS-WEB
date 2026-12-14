"use client";

import { messagesApi } from "@/lib/api";
import { usePlatformDetail } from "@/lib/platform/PlatformDetailContext";
import { useApiData } from "@/lib/hooks/useApiData";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { ConversationThread } from "@/components/messaging/ConversationThread";

export default function PlatformChannelPage() {
  const { platform } = usePlatformDetail();
  const { data: channel, isLoading, error } = useApiData(() => messagesApi.getPlatformChannel(platform.id), [platform.id]);

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  }
  if (error || !channel) return <Alert variant="error">{error ?? "Could not load the channel."}</Alert>;

  return (
    <div className="h-[600px] overflow-hidden rounded-lg border border-border-subtle bg-surface">
      <ConversationThread conversationId={channel.id} />
    </div>
  );
}
