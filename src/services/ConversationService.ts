import { Conversation } from '../models/Conversation';
import { ApiService } from './ApiService';
import { WebSocketService } from './WebSocketService';

type Listener = () => void;
type UnreadCountListener = (count: number) => void;

export class ConversationService {
  private apiService: ApiService;
  private webSocketService: WebSocketService;

  private _conversations: Conversation[] = [];
  private _isLoading: boolean = false;
  private _error: string | null = null;
  private _activeConversationId: string | null = null;
  private _unreadMessageCount: number = 0;
  private _externalUnreadBaseline: number = 0;
  private _unreadCounts: Map<string, number> = new Map();

  private listeners: Set<Listener> = new Set();
  private unreadCountListeners: Set<UnreadCountListener> = new Set();
  private unsubscribeWs?: () => void;

  public onNewMessage?: (conversation: Conversation) => void;

  constructor(apiService: ApiService, webSocketService: WebSocketService) {
    this.apiService = apiService;
    this.webSocketService = webSocketService;
    this.unsubscribeWs = this.webSocketService.subscribe(this.handleWebSocketMessage.bind(this));
  }

  public get conversations(): Conversation[] {
    return [...this._conversations];
  }

  public get isLoading(): boolean {
    return this._isLoading;
  }

  public get error(): string | null {
    return this._error;
  }

  public get activeConversationId(): string | null {
    return this._activeConversationId;
  }

  public get unreadMessageCount(): number {
    return this._unreadMessageCount;
  }

  public addListener(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public onUnreadCountChange(listener: UnreadCountListener): () => void {
    this.unreadCountListeners.add(listener);
    return () => {
      this.unreadCountListeners.delete(listener);
    };
  }

  public removeUnreadCountListener(listener: UnreadCountListener): void {
    this.unreadCountListeners.delete(listener);
  }

  private notifyListeners(): void {
    this.listeners.forEach((l) => {
      try {
        l();
      } catch (_) {}
    });
  }

  private notifyUnreadCountChange(): void {
    this.unreadCountListeners.forEach((l) => {
      try {
        l(this._unreadMessageCount);
      } catch (_) {}
    });
  }

  public setActiveConversationId(id: string | null): void {
    this._activeConversationId = id;
    if (id) {
      this.markAsRead(id);
    }
  }

  public async loadConversations(userId: string): Promise<void> {
    this._isLoading = true;
    this._error = null;

    try {
      const convs = await this.apiService.getConversations(userId);
      convs.sort((a, b) => b.lastMessageAt - a.lastMessageAt);
      this._conversations = convs;

      this._externalUnreadBaseline = 0;
      this._unreadCounts.clear();
      for (const c of convs) {
        this._unreadCounts.set(c.id, c.unreadMessages);
      }
      this.updateTotalUnreadCount();
    } catch (e: any) {
      this._error = e.message || 'Failed to load conversations';
    } finally {
      this._isLoading = false;
      this.notifyListeners();
    }
  }

  public async createConversation(
    userId: string,
    agentName: string = 'support_agent'
  ): Promise<Conversation> {
    const conversation = await this.apiService.createConversation(userId, agentName);
    this._conversations.unshift(conversation);
    this.notifyListeners();
    return conversation;
  }

  public markAsRead(conversationId: string): void {
    this._unreadCounts.set(conversationId, 0);
    this.updateTotalUnreadCount();

    const index = this._conversations.findIndex((c) => c.id === conversationId);
    if (index !== -1) {
      this._conversations[index] = {
        ...this._conversations[index],
        unreadMessages: 0,
      };
      this.notifyListeners();
    }
  }

  public sendReadReceipt(conversationId: string): void {
    this.webSocketService.send({
      type: 'read_receipt',
      conversationId,
    });
    this.markAsRead(conversationId);
  }

  public async rateConversation(conversationId: string, rating: number): Promise<void> {
    await this.apiService.rateConversation(conversationId, rating);

    const index = this._conversations.findIndex((c) => c.id === conversationId);
    if (index !== -1) {
      this._conversations[index] = {
        ...this._conversations[index],
        userSatisfaction: rating,
      };
      this.notifyListeners();
    }
  }

  private updateTotalUnreadCount(): void {
    let sum = this._externalUnreadBaseline;
    this._unreadCounts.forEach((count) => {
      sum += count;
    });
    if (this._unreadMessageCount !== sum) {
      this._unreadMessageCount = sum;
      this.notifyUnreadCountChange();
    }
  }

  public updateConversation(conversation: Conversation): void {
    const index = this._conversations.findIndex((c) => c.id === conversation.id);
    if (index !== -1) {
      this._conversations[index] = conversation;
    } else {
      this._conversations.push(conversation);
      this._conversations.sort((a, b) => b.lastMessageAt - a.lastMessageAt);
    }

    this._unreadCounts.set(conversation.id, conversation.unreadMessages);
    this.updateTotalUnreadCount();
    this.notifyListeners();
  }

  public incrementUnreadCount(conversationId: string): void {
    const current = this._unreadCounts.get(conversationId) ?? 0;
    const next = current + 1;
    this._unreadCounts.set(conversationId, next);

    const index = this._conversations.findIndex((c) => c.id === conversationId);
    if (index !== -1) {
      this._conversations[index] = {
        ...this._conversations[index],
        unreadMessages: next,
      };
    }
    this.updateTotalUnreadCount();
    this.notifyListeners();
  }

  public setTotalUnreadCount(count: number): void {
    const normalized = Math.max(0, count);
    if (normalized === 0) {
      this._unreadCounts.forEach((_, id) => this._unreadCounts.set(id, 0));
      this._externalUnreadBaseline = 0;
    } else {
      let mapSum = 0;
      this._unreadCounts.forEach((c) => {
        mapSum += c;
      });
      this._externalUnreadBaseline = Math.max(0, normalized - mapSum);
    }

    if (this._unreadMessageCount !== normalized) {
      this._unreadMessageCount = normalized;
      this.notifyUnreadCountChange();
      this.notifyListeners();
    }
  }

  private handleWebSocketMessage(data: Record<string, any>): void {
    if (data.role === 'assistant' || data.role === 'human' || data.role === 'user') {
      const conversationId = data.conversationId;
      if (!conversationId) return;

      const index = this._conversations.findIndex((c) => c.id === conversationId);
      const content = data.content as string | undefined;
      const createdAt = typeof data.createdAt === 'number' ? data.createdAt : Date.now();
      const role = data.role as string | undefined;
      const displayName = data.displayName as string | undefined;

      // Clean preview of JSON code blocks
      let preview = content;
      if (content) {
        preview = content.replace(/```json\s*(\{[\s\S]*?\})\s*```/g, '').trim();
      }

      if (index !== -1) {
        let conversation = this._conversations[index];
        let newDisplayName = conversation.displayName;
        let unreadCount = conversation.unreadMessages;

        if (role === 'assistant' || role === 'human') {
          if (displayName) {
            newDisplayName = displayName;
          }
          if (this._activeConversationId !== conversationId) {
            unreadCount++;
            this._unreadCounts.set(conversationId, (this._unreadCounts.get(conversationId) ?? 0) + 1);
          }
        }

        conversation = {
          ...conversation,
          lastMessagePreview: preview,
          lastMessageAt: createdAt,
          displayName: newDisplayName,
          unreadMessages: unreadCount,
        };

        this._conversations.splice(index, 1);
        this._conversations.unshift(conversation);
        this.updateTotalUnreadCount();
        this.notifyListeners();

        if (this._activeConversationId !== conversationId && (role === 'assistant' || role === 'human')) {
          this.onNewMessage?.(conversation);
        }
      } else {
        if (role === 'assistant' || role === 'human') {
          const conversation: Conversation = {
            id: conversationId,
            appId: '',
            status: 'active',
            autoReply: false,
            startedAt: createdAt,
            lastMessageAt: createdAt,
            displayName: displayName ?? 'Support',
            lastMessagePreview: preview,
            unreadMessages: 1,
            tags: [],
            customData: {},
            hasTicket: false,
            hasTask: false,
          };

          if (this._activeConversationId !== conversationId) {
            this.onNewMessage?.(conversation);
            this._unreadCounts.set(conversationId, (this._unreadCounts.get(conversationId) ?? 0) + 1);
            this.updateTotalUnreadCount();
          }
        }
      }
    }
  }

  public dispose(): void {
    if (this.unsubscribeWs) {
      this.unsubscribeWs();
    }
    this.listeners.clear();
    this.unreadCountListeners.clear();
  }
}
