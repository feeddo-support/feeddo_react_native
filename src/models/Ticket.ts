export interface Ticket {
  id: string;
  title: string;
  description: string;
  priority: string;
  isResolved: boolean;
  createdAt: number;
  updatedAt: number;
  isOwner: boolean;
  conversationId?: string;
}

export function parseTicket(json: any): Ticket {
  return {
    id: json.id,
    title: json.title,
    description: json.description,
    priority: json.priority ?? 'medium',
    isResolved: Boolean(json.isResolved ?? json.is_resolved ?? false),
    createdAt: Number(json.createdAt ?? json.created_at ?? 0),
    updatedAt: Number(json.updatedAt ?? json.updated_at ?? 0),
    isOwner: Boolean(json.isOwner ?? json.is_owner ?? false),
    conversationId: json.conversationId ?? json.conversation_id,
  };
}
