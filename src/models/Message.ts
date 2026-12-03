export interface Message {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'human' | 'function' | string;
  content?: string;
  hasAttachments: boolean;
  attachments?: any;
  createdAt: number;
  displayName?: string;
}

export function parseMessage(json: any): Message {
  let attachmentsValue = json.attachments;
  if (typeof attachmentsValue === 'string') {
    try {
      const parsed = JSON.parse(attachmentsValue);
      if (Array.isArray(parsed)) {
        attachmentsValue = parsed;
      }
    } catch (_) {}
  }

  return {
    id: json.id,
    conversationId: json.conversationId ?? json.conversation_id,
    role: json.role,
    content: json.content,
    hasAttachments:
      json.hasAttachments === true ||
      json.has_attachments === 1 ||
      json.has_attachments === true,
    attachments: attachmentsValue,
    createdAt: json.createdAt ?? json.created_at ?? Date.now(),
    displayName: json.displayName ?? json.display_name,
  };
}
