import { StorageHelper } from '../utils/StorageHelper';

type MessageHandler = (data: Record<string, any>) => void;

export class WebSocketService {
  private ws: WebSocket | null = null;
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private userId: string | null = null;
  private currentConversationId: string | null = null;
  private isDisposed: boolean = false;
  private isConnected: boolean = false;
  private retryCount: number = 0;
  private static readonly MAX_RETRIES = 3;
  private listeners: Set<MessageHandler> = new Set();
  private reconnectTimer: any = null;
  private pendingQueue: Array<Record<string, any>> = [];

  constructor(baseUrl: string, apiKey: string) {
    this.baseUrl = baseUrl;
    this.apiKey = apiKey;
  }

  public setUserId(userId: string) {
    this.userId = userId;
  }

  public getUserId(): string | null {
    return this.userId;
  }

  public subscribe(handler: MessageHandler): () => void {
    this.listeners.add(handler);
    return () => {
      this.listeners.delete(handler);
    };
  }

  private notifyListeners(data: Record<string, any>) {
    this.listeners.forEach((listener) => {
      try {
        listener(data);
      } catch (err) {
        console.warn('[Feeddo WS] Listener error:', err);
      }
    });
  }

  public async connect(userId: string, conversationId?: string, isRetry: boolean = false): Promise<void> {
    this.isDisposed = false;
    this.userId = userId;

    if (!isRetry) {
      this.retryCount = 0;
    }

    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      if (this.currentConversationId === (conversationId ?? null)) {
        return;
      }
      console.log(`[Feeddo WS] Switching conversation from ${this.currentConversationId} to ${conversationId}`);
      this.ws.close();
      this.ws = null;
      this.isConnected = false;
    }

    this.currentConversationId = conversationId ?? null;

    try {
      const wsUrl = this.baseUrl
        .replace(/^https:\/\//, 'wss://')
        .replace(/^http:\/\//, 'ws://');

      const queryParts: string[] = [
        `apiKey=${encodeURIComponent(this.apiKey)}`,
        `userId=${encodeURIComponent(userId)}`,
      ];

      if (conversationId) {
        queryParts.push(`conversationId=${encodeURIComponent(conversationId)}`);
      }

      const fullUrl = `${wsUrl}/chat/ws?${queryParts.join('&')}`;
      console.log('[Feeddo WS] Connecting to:', fullUrl);

      if (this.ws) {
        try {
          this.ws.close();
        } catch (_) {}
        this.ws = null;
      }

      this.ws = new WebSocket(fullUrl);

      this.ws.onopen = () => {
        console.log('[Feeddo WS] Connected successfully!');
        this.isConnected = true;
        this.retryCount = 0;

        // Flush queued messages
        while (this.pendingQueue.length > 0) {
          const msg = this.pendingQueue.shift();
          if (msg && this.ws && this.ws.readyState === WebSocket.OPEN) {
            console.log('[Feeddo WS] Sending queued message:', JSON.stringify(msg));
            this.ws.send(JSON.stringify(msg));
          }
        }
      };

      this.ws.onmessage = (event) => {
        this.retryCount = 0;
        try {
          console.log('[Feeddo WS] Received:', event.data);
          const data = JSON.parse(event.data);
          this.notifyListeners(data);
        } catch (e) {
          console.warn('[Feeddo WS] Error decoding message:', e);
        }
      };

      this.ws.onerror = (e) => {
        console.warn('[Feeddo WS] Error event:', e);
        this.isConnected = false;
      };

      this.ws.onclose = (event) => {
        console.log(`[Feeddo WS] Closed (code: ${event?.code}, reason: ${event?.reason})`);
        this.isConnected = false;
      };
    } catch (e) {
      this.isConnected = false;
      console.warn('[Feeddo WS] Connect exception:', e);
    }
  }

  public async send(message: Record<string, any>): Promise<void> {
    if (this.isConnected && this.ws && this.ws.readyState === WebSocket.OPEN) {
      console.log('[Feeddo WS] Sending:', JSON.stringify(message));
      this.ws.send(JSON.stringify(message));
      return;
    }

    // Socket not open - queue message
    console.log('[Feeddo WS] Socket not open (state: ' + (this.ws ? this.ws.readyState : 'null') + '), queueing message');
    this.pendingQueue.push(message);

    // If socket is already in connecting state, it will flush in onopen
    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      return;
    }

    // Otherwise initiate connection
    if (!this.userId) {
      this.userId = await StorageHelper.getOrCreateLocalUserId();
    }

    if (this.userId) {
      await this.connect(this.userId, this.currentConversationId ?? undefined);
    } else {
      console.warn('[Feeddo WS] Cannot connect - userId is still null after fallback');
    }
  }

  public disconnect(): void {
    this.isDisposed = true;
    this.isConnected = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  public dispose(): void {
    this.disconnect();
    this.pendingQueue = [];
    this.listeners.clear();
  }
}
