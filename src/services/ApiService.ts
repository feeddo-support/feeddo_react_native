import { EndUser, UpsertEndUserResponse } from '../models/EndUser';
import { Conversation, parseConversation } from '../models/Conversation';
import { Message, parseMessage } from '../models/Message';
import { Task, parseTask } from '../models/Task';
import { Ticket, parseTicket } from '../models/Ticket';
import { TaskComment, parseTaskComment } from '../models/TaskComment';
import { HomeData, parseHomeData } from '../models/HomeData';
import { FeeddoNotification, parseFeeddoNotification } from '../models/FeeddoNotification';

export class FeeddoApiException extends Error {
  public statusCode?: number;
  public details?: any;

  constructor(message: string, statusCode?: number, details?: any) {
    super(`FeeddoApiException: ${message}${statusCode ? ` (Status: ${statusCode})` : ''}`);
    this.name = 'FeeddoApiException';
    this.statusCode = statusCode;
    this.details = details;
  }
}

export interface UnreadData {
  success: boolean;
  hasActiveConversation: boolean;
  unreadMessageCount: number;
  recentConversation?: Conversation;
}

export class ApiService {
  public readonly apiUrl: string;
  public readonly apiKey: string;

  constructor(apiUrl: string, apiKey: string) {
    this.apiUrl = apiUrl;
    this.apiKey = apiKey;
  }

  private get headers(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'x-api-key': this.apiKey,
    };
  }

  private async handleResponse<T>(res: Response, fallbackError: string): Promise<T> {
    let json: any;
    try {
      json = await res.json();
    } catch (_) {
      json = {};
    }

    if (!res.ok) {
      const errMsg = json.error || json.message || fallbackError;
      throw new FeeddoApiException(errMsg, res.status, json.details);
    }
    return json as T;
  }

  public async upsertEndUser(user: EndUser): Promise<UpsertEndUserResponse> {
    const url = `${this.apiUrl}/end-users/upsert`;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: this.headers,
        body: JSON.stringify(user),
      });

      const json = await this.handleResponse<any>(res, 'Failed to upsert end user');
      return {
        success: Boolean(json.success),
        userId: json.userId,
        externalUserId: json.externalUserId,
        action: json.action ?? 'updated',
        recentConversation: json.recentConversation,
      };
    } catch (e: any) {
      if (e instanceof FeeddoApiException) throw e;
      throw new FeeddoApiException(`Network error: ${e.message}`, undefined, e);
    }
  }

  public async getHomeData(userId: string): Promise<HomeData> {
    const url = `${this.apiUrl}/end-users/home?userId=${encodeURIComponent(userId)}`;
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: this.headers,
      });

      const json = await this.handleResponse<any>(res, 'Failed to get home data');
      return parseHomeData(json);
    } catch (e: any) {
      if (e instanceof FeeddoApiException) throw e;
      throw new FeeddoApiException(`Network error: ${e.message}`, undefined, e);
    }
  }

  public async getUnreadData(userId: string, timeoutMs: number = 3000): Promise<UnreadData | null> {
    const url = `${this.apiUrl}/end-users/unread?userId=${encodeURIComponent(userId)}`;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const fetchPromise = fetch(url, {
        method: 'GET',
        headers: this.headers,
      });

      const timeoutPromise = new Promise<Response>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Request timed out')), timeoutMs);
      });

      const res = await Promise.race<Response>([fetchPromise, timeoutPromise]);

      if (!res.ok) return null;
      const json = await res.json();
      return {
        success: Boolean(json.success),
        hasActiveConversation: Boolean(json.hasActiveConversation),
        unreadMessageCount: Number(json.unreadMessageCount ?? 0),
        recentConversation: json.recentConversation
          ? parseConversation(json.recentConversation)
          : undefined,
      };
    } catch (_) {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  public async getNotifications(
    userId: string,
    limit: number = 50,
    offset: number = 0
  ): Promise<FeeddoNotification[]> {
    const url = `${this.apiUrl}/end-users/notifications?userId=${encodeURIComponent(
      userId
    )}&limit=${limit}&offset=${offset}`;

    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: this.headers,
      });

      const json = await this.handleResponse<any>(res, 'Failed to get notifications');
      const list = json.notifications;
      if (Array.isArray(list)) {
        return list.map(parseFeeddoNotification);
      }
      return [];
    } catch (e: any) {
      if (e instanceof FeeddoApiException) throw e;
      throw new FeeddoApiException(`Network error: ${e.message}`, undefined, e);
    }
  }

  public async getConversations(userId: string): Promise<Conversation[]> {
    const url = `${this.apiUrl}/conversations?userId=${encodeURIComponent(userId)}`;
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: this.headers,
      });

      const json = await this.handleResponse<any>(res, 'Failed to get conversations');
      const list = json.conversations;
      if (Array.isArray(list)) {
        return list.map(parseConversation);
      }
      return [];
    } catch (e: any) {
      if (e instanceof FeeddoApiException) throw e;
      throw new FeeddoApiException(`Network error: ${e.message}`, undefined, e);
    }
  }

  public async getConversation(conversationId: string): Promise<Conversation> {
    const url = `${this.apiUrl}/conversations/${encodeURIComponent(conversationId)}`;
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: this.headers,
      });

      const json = await this.handleResponse<any>(res, 'Failed to get conversation');
      if (json.conversation) {
        return parseConversation(json.conversation);
      }
      throw new FeeddoApiException('Conversation not found or invalid response');
    } catch (e: any) {
      if (e instanceof FeeddoApiException) throw e;
      throw new FeeddoApiException(`Network error: ${e.message}`, undefined, e);
    }
  }

  public async createConversation(
    userId: string,
    agentName: string = 'support_agent'
  ): Promise<Conversation> {
    const url = `${this.apiUrl}/conversations`;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: this.headers,
        body: JSON.stringify({ userId, agentName }),
      });

      const json = await this.handleResponse<any>(res, 'Failed to create conversation');
      const conversationId = json.conversationId;
      return await this.getConversation(conversationId);
    } catch (e: any) {
      if (e instanceof FeeddoApiException) throw e;
      throw new FeeddoApiException(`Network error: ${e.message}`, undefined, e);
    }
  }

  public async getMessages(conversationId: string): Promise<Message[]> {
    const url = `${this.apiUrl}/conversations/${encodeURIComponent(conversationId)}/messages`;
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: this.headers,
      });

      const json = await this.handleResponse<any>(res, 'Failed to get messages');
      const list = json.messages;
      if (Array.isArray(list)) {
        return list.map(parseMessage);
      }
      return [];
    } catch (e: any) {
      if (e instanceof FeeddoApiException) throw e;
      throw new FeeddoApiException(`Network error: ${e.message}`, undefined, e);
    }
  }

  public async getTask(taskId: string, userId?: string): Promise<Task> {
    let url = `${this.apiUrl}/tasks/${encodeURIComponent(taskId)}`;
    if (userId) {
      url += `?userId=${encodeURIComponent(userId)}`;
    }

    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: this.headers,
      });

      const json = await this.handleResponse<any>(res, 'Failed to get task');
      if (json.task) {
        return parseTask(json.task);
      }
      throw new FeeddoApiException('Task not found or invalid response');
    } catch (e: any) {
      if (e instanceof FeeddoApiException) throw e;
      throw new FeeddoApiException(`Network error: ${e.message}`, undefined, e);
    }
  }

  public async getTicket(ticketId: string, userId?: string): Promise<Ticket> {
    let url = `${this.apiUrl}/tickets/${encodeURIComponent(ticketId)}`;
    if (userId) {
      url += `?userId=${encodeURIComponent(userId)}`;
    }

    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: this.headers,
      });

      const json = await this.handleResponse<any>(res, 'Failed to get ticket');
      if (json.ticket) {
        return parseTicket(json.ticket);
      }
      throw new FeeddoApiException('Ticket not found or invalid response');
    } catch (e: any) {
      if (e instanceof FeeddoApiException) throw e;
      throw new FeeddoApiException(`Network error: ${e.message}`, undefined, e);
    }
  }

  public async getTickets(userId: string): Promise<Ticket[]> {
    const url = `${this.apiUrl}/tickets?userId=${encodeURIComponent(userId)}`;
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: this.headers,
      });

      const json = await this.handleResponse<any>(res, 'Failed to get tickets');
      const list = json.tickets;
      if (Array.isArray(list)) {
        return list.map(parseTicket);
      }
      return [];
    } catch (e: any) {
      if (e instanceof FeeddoApiException) throw e;
      throw new FeeddoApiException(`Network error: ${e.message}`, undefined, e);
    }
  }

  public async getTasks(options: {
    userId?: string;
    type?: string;
    priority?: string;
    sortBy?: string;
    sortOrder?: string;
    page?: number;
    limit?: number;
    createdByMe?: boolean;
  }): Promise<Task[]> {
    const queryParts: string[] = [];
    if (options.userId) queryParts.push(`userId=${encodeURIComponent(options.userId)}`);
    if (options.type) queryParts.push(`type=${encodeURIComponent(options.type)}`);
    if (options.priority) queryParts.push(`priority=${encodeURIComponent(options.priority)}`);
    if (options.sortBy) queryParts.push(`sortBy=${encodeURIComponent(options.sortBy)}`);
    if (options.sortOrder) queryParts.push(`sortOrder=${encodeURIComponent(options.sortOrder)}`);
    if (options.page !== undefined) queryParts.push(`page=${encodeURIComponent(options.page.toString())}`);
    if (options.limit !== undefined) queryParts.push(`limit=${encodeURIComponent(options.limit.toString())}`);
    if (options.createdByMe !== undefined) {
      queryParts.push(`createdByMe=${encodeURIComponent(options.createdByMe.toString())}`);
    }

    const qs = queryParts.join('&');
    const url = qs ? `${this.apiUrl}/tasks?${qs}` : `${this.apiUrl}/tasks`;
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: this.headers,
      });

      const json = await this.handleResponse<any>(res, 'Failed to get tasks');
      const list = json.tasks;
      if (Array.isArray(list)) {
        return list.map(parseTask);
      }
      return [];
    } catch (e: any) {
      if (e instanceof FeeddoApiException) throw e;
      throw new FeeddoApiException(`Network error: ${e.message}`, undefined, e);
    }
  }

  public async addTaskComment(
    taskId: string,
    content: string,
    options?: {
      userId?: string;
      attachments?: Array<Record<string, any>>;
    }
  ): Promise<TaskComment> {
    let url = `${this.apiUrl}/tasks/${encodeURIComponent(taskId)}/comments`;
    if (options?.userId) {
      url += `?userId=${encodeURIComponent(options.userId)}`;
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: this.headers,
        body: JSON.stringify({
          content,
          attachments: options?.attachments,
        }),
      });

      const json = await this.handleResponse<any>(res, 'Failed to add comment');
      if (json.comment) {
        return parseTaskComment(json.comment);
      }
      throw new FeeddoApiException('Failed to add comment');
    } catch (e: any) {
      if (e instanceof FeeddoApiException) throw e;
      throw new FeeddoApiException(`Network error: ${e.message}`, undefined, e);
    }
  }

  public async voteTask(
    taskId: string,
    voteType: string,
    options?: { userId?: string }
  ): Promise<{ success: boolean; upvoteCount?: number }> {
    let url = `${this.apiUrl}/tasks/${encodeURIComponent(taskId)}/vote`;
    if (options?.userId) {
      url += `?userId=${encodeURIComponent(options.userId)}`;
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: this.headers,
        body: JSON.stringify({ voteType }),
      });

      const json = await this.handleResponse<any>(res, 'Failed to vote on task');
      return {
        success: Boolean(json.success),
        upvoteCount: json.upvoteCount !== undefined ? Number(json.upvoteCount) : undefined,
      };
    } catch (e: any) {
      if (e instanceof FeeddoApiException) throw e;
      throw new FeeddoApiException(`Network error: ${e.message}`, undefined, e);
    }
  }

  public async rateConversation(conversationId: string, rating: number): Promise<void> {
    const url = `${this.apiUrl}/conversations/${encodeURIComponent(conversationId)}/satisfaction`;
    try {
      const res = await fetch(url, {
        method: 'PUT',
        headers: this.headers,
        body: JSON.stringify({ rating }),
      });

      await this.handleResponse<any>(res, 'Failed to rate conversation');
    } catch (e: any) {
      if (e instanceof FeeddoApiException) throw e;
      throw new FeeddoApiException(`Network error: ${e.message}`, undefined, e);
    }
  }

  public async uploadMedia(
    file: { uri: string; name?: string; type?: string },
    userId: string
  ): Promise<Record<string, any>> {
    const url = `${this.apiUrl}/media/upload?userId=${encodeURIComponent(userId)}`;

    const formData = new FormData();
    formData.append('file', {
      uri: file.uri,
      name: file.name || 'upload.jpg',
      type: file.type || 'image/jpeg',
    } as any);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'x-api-key': this.apiKey,
        },
        body: formData,
      });

      const json = await this.handleResponse<any>(res, 'Failed to upload media');
      if (json.success && json.media) {
        return json.media;
      }
      throw new FeeddoApiException(json.error || 'Upload failed');
    } catch (e: any) {
      if (e instanceof FeeddoApiException) throw e;
      throw new FeeddoApiException(`Network error: ${e.message}`, undefined, e);
    }
  }
}
