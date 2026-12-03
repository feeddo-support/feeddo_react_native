import { Task, parseTask } from './Task';
import { Ticket, parseTicket } from './Ticket';
import { Conversation, parseConversation } from './Conversation';

export interface HomeData {
  hasConversation: boolean;
  hasTicket: boolean;
  hasTasks: boolean;
  unreadMessageCount: number;
  unreadNotificationCount: number;
  chatbotName?: string;
  recentTicket?: Ticket;
  recentTask?: Task;
  recentConversation?: Conversation;
}

export function parseHomeData(json: any): HomeData {
  return {
    hasConversation: Boolean(json.hasConversation ?? json.has_conversation ?? false),
    hasTicket: Boolean(json.hasTicket ?? json.has_ticket ?? false),
    hasTasks: Boolean(json.hasTasks ?? json.has_tasks ?? false),
    unreadMessageCount: Number(json.unreadMessageCount ?? json.unread_message_count ?? 0),
    unreadNotificationCount: Number(
      json.unreadNotificationCount ?? json.unread_notification_count ?? 0
    ),
    chatbotName: json.chatbotName ?? json.chatbot_name,
    recentTicket: json.recentTicket ? parseTicket(json.recentTicket) : undefined,
    recentTask: json.recentTask ? parseTask(json.recentTask) : undefined,
    recentConversation: json.recentConversation
      ? parseConversation(json.recentConversation)
      : undefined,
  };
}
