export type ConversationReadState = {
  customer_id: string;
  last_message_at: string;
  customer_read_at: string;
  seller_read_at: string;
  store: { owner_id: string } | null;
};

/** Unread state is derived only for a participant of the conversation. */
export function conversationUnread(conversation: ConversationReadState, userId: string): boolean {
  const lastMessage = Date.parse(conversation.last_message_at);
  if (!Number.isFinite(lastMessage)) return false;
  const readAt = conversation.store?.owner_id === userId
    ? conversation.seller_read_at
    : conversation.customer_id === userId
      ? conversation.customer_read_at
      : null;
  if (!readAt) return false;
  const readTime = Date.parse(readAt);
  return Number.isFinite(readTime) && lastMessage > readTime;
}

export function participantInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "LT";
  if (parts.length === 1) return (parts[0]?.slice(0, 2) ?? "LT").toUpperCase();
  return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
}
