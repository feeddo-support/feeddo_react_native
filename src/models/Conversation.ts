export interface Conversation {
  id: string;
  appId: string;
  status: 'active' | 'resolved' | string;
  title?: string;
  displayName?: string;
  lastMessagePreview?: string;
  autoReply: boolean;
  startedAt: number;
  lastMessageAt: number;
  resolvedAt?: number;
  resolvedBy?: string;
  userSatisfaction?: number;
  tags: string[];
  customData: Record<string, any>;
  unreadMessages: number;
  hasTicket: boolean;
  ticketStatus?: string;
  hasTask: boolean;
  taskStatus?: string;
}

export interface GetConversationsResponse {
  success: boolean;
  conversations: Conversation[];
}

export function parseConversation(json: any): Conversation {
  return {
    id: json.id,
    appId: json.appId ?? json.app_id ?? '',
    status: json.status ?? 'active',
    title: json.title,
    displayName: json.displayName ?? json.display_name,
    lastMessagePreview: json.lastMessagePreview ?? json.last_message_preview,
    autoReply: json.autoReply !== undefined ? Boolean(json.autoReply) : Boolean(json.auto_reply),
    startedAt: json.startedAt ?? json.started_at ?? Date.now(),
    lastMessageAt: json.lastMessageAt ?? json.last_message_at ?? Date.now(),
    resolvedAt: json.resolvedAt ?? json.resolved_at,
    resolvedBy: json.resolvedBy ?? json.resolved_by,
    userSatisfaction: json.userSatisfaction ?? json.user_satisfaction,
    tags: Array.isArray(json.tags) ? json.tags.map(String) : [],
    customData: json.customData ?? json.custom_data ?? {},
    unreadMessages: Number(json.unreadMessages ?? json.unread_messages ?? 0),
    hasTicket: Boolean(json.hasTicket ?? json.has_ticket ?? false),
    ticketStatus: json.ticketStatus ?? json.ticket_status,
    hasTask: Boolean(json.hasTask ?? json.has_task ?? false),
    taskStatus: json.taskStatus ?? json.task_status,
  };
}
