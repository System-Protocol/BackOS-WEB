import { apiClient } from "./client";
import type { Conversation, Message } from "@/types";

export const messagesApi = {
  listConversations: () => apiClient.get<Conversation[]>("/messages/conversations"),
  getUnreadCount: () => apiClient.get<{ count: number }>("/messages/unread-count"),
  getMessages: (conversationId: string, limit = 50) =>
    apiClient.get<Message[]>(`/messages/conversations/${conversationId}`, { limit }),
  sendToConversation: (conversationId: string, content: string, replyToId?: string) =>
    apiClient.post<Message>(`/messages/conversations/${conversationId}`, { content, replyToId }),
  sendDirect: (userId: string, content: string, replyToId?: string) =>
    apiClient.post<Message>(`/messages/direct/${userId}`, { content, replyToId }),
  getPlatformChannel: (platformId: string) => apiClient.get<Conversation>(`/platforms/${platformId}/channel`),
  /** `scope: 'me'` hides the message just for the current user; `'everyone'` retracts it for
   *  every participant, and is only accepted by the backend if the current user sent it. */
  deleteMessage: (messageId: string, scope: "me" | "everyone") =>
    apiClient.delete<{ message: string }>(`/messages/${messageId}`, { scope }),
};
