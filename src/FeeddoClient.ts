import { Platform } from 'react-native';
import { ApiService, UnreadData } from './services/ApiService';
import { WebSocketService } from './services/WebSocketService';
import { ConversationService } from './services/ConversationService';
import { FeeddoConfig } from './config/FeeddoConfig';
import { FeeddoTheme } from './theme/FeeddoTheme';
import { EndUser } from './models/EndUser';
import { Conversation, parseConversation } from './models/Conversation';
import { HomeData } from './models/HomeData';
import { Ticket } from './models/Ticket';
import { TaskComment } from './models/TaskComment';
import { FeeddoPushProviderType } from './models/PushProvider';
import { StorageHelper, StorageAdapter } from './utils/StorageHelper';
import { DeviceInfoHelper } from './utils/DeviceInfoHelper';
import { getFeeddoNativeModule } from './native/FeeddoNative';
import {
  NotificationDeduplicator,
  buildNotificationDedupKey,
  intValue,
  isConversationNotification,
  isTaskNotification,
  normalizeNotificationPayload,
  stringValue,
} from './utils/NotificationSupport';

export interface InitResult {
  userId: string;
  recentConversation?: Conversation;
  hasUnreadMessages: boolean;
}

export interface DesktopConstraints {
  maxWidth?: number;
  maxHeight?: number;
}

export interface ModalState {
  visible: boolean;
  initialScreen: 'home' | 'chat' | 'messages' | 'tickets' | 'tasks';
  initialConversation?: Conversation | null;
  initialChatMessage?: string;
  initialTaskId?: string;
  theme?: FeeddoTheme;
  useSmallWindowOnDesktop?: boolean;
  desktopConstraints?: DesktopConstraints;
  navigationId?: number;
}

export interface InAppNotificationState {
  visible: boolean;
  title: string;
  body: string;
  timestamp?: number;
  data?: Record<string, any>;
  theme?: FeeddoTheme;
  duration?: number;
  onTap?: () => void;
}

export class FeeddoInternal {
  private static _instance: FeeddoInternal | null = null;
  private static unreadListeners: Set<(count: number) => void> = new Set();
  private static modalStateListeners: Set<(state: ModalState) => void> = new Set();
  private static inAppNotificationListeners: Set<(state: InAppNotificationState) => void> =
    new Set();
  private static clearNotificationsListeners: Set<() => void> = new Set();
  private static pendingBanners: InAppNotificationState[] = [];
  private static pendingNotificationTap: {
    data: Record<string, any>;
    theme?: FeeddoTheme;
  } | null = null;
  private static currentModalState: ModalState = {
    visible: false,
    initialScreen: 'home',
  };

  public readonly apiService: ApiService;
  public readonly webSocketService: WebSocketService;
  public readonly conversationService: ConversationService;

  private _cachedUserId: string | null = null;
  private _chatBotName: string = 'Feeddo';
  private _recentConversation: Conversation | null = null;
  private _isInAppNotificationOn: boolean = true;
  private _notificationTheme: FeeddoTheme = FeeddoTheme.dark();
  private _notificationDuration: number = 10000;

  private initLock: Promise<string> | null = null;
  private notificationListeners: Set<(data: Record<string, any>) => void> = new Set();
  private notificationDeduplicator = new NotificationDeduplicator();
  private unsubscribeWsNotifications?: () => void;
  private unsubscribeConvUnread?: () => void;

  private constructor(apiKey: string) {
    this.apiService = new ApiService(FeeddoConfig.apiUrl, apiKey);
    this.webSocketService = new WebSocketService(this.apiService.apiUrl, this.apiService.apiKey);
    this.conversationService = new ConversationService(this.apiService, this.webSocketService);

    this.unsubscribeWsNotifications = this.webSocketService.subscribe(
      this.handleWebSocketNotification.bind(this)
    );
    this.unsubscribeConvUnread = this.conversationService.onUnreadCountChange((count) => {
      FeeddoInternal.notifyUnreadListeners(count);
    });
  }

  public static get instance(): FeeddoInternal {
    if (!this._instance) {
      throw new Error('Feeddo not initialized. Call Feeddo.init() first.');
    }
    return this._instance;
  }

  public static get isInitialized(): boolean {
    return Boolean(this._instance && this._instance.apiService.apiKey);
  }

  private static notifyUnreadListeners(count: number): void {
    this.unreadListeners.forEach((l) => {
      try {
        l(count);
      } catch (_) {}
    });
  }

  public static addUnreadCountListener(listener: (count: number) => void): () => void {
    this.unreadListeners.add(listener);
    if (this._instance) {
      try {
        listener(this._instance.conversationService.unreadMessageCount);
      } catch (_) {}
    }
    return () => {
      this.unreadListeners.delete(listener);
    };
  }

  public get userId(): string | null {
    return this._cachedUserId;
  }

  public get chatBotName(): string {
    return this._chatBotName;
  }

  public get recentConversation(): Conversation | null {
    return this._recentConversation;
  }

  public get isInAppNotificationOn(): boolean {
    return this._isInAppNotificationOn;
  }

  public get notificationTheme(): FeeddoTheme {
    return this._notificationTheme;
  }

  public get notificationDuration(): number {
    return this._notificationDuration;
  }

  public subscribeNotifications(listener: (data: Record<string, any>) => void): () => void {
    this.notificationListeners.add(listener);
    return () => {
      this.notificationListeners.delete(listener);
    };
  }

  public static onModalStateChange(listener: (state: ModalState) => void): () => void {
    this.modalStateListeners.add(listener);
    listener(this.currentModalState);
    return () => {
      this.modalStateListeners.delete(listener);
    };
  }

  public onModalStateChange(listener: (state: ModalState) => void): () => void {
    return FeeddoInternal.onModalStateChange(listener);
  }

  public static onInAppNotification(
    listener: (state: InAppNotificationState) => void
  ): () => void {
    this.inAppNotificationListeners.add(listener);
    if (this.pendingBanners.length > 0) {
      const queued = [...this.pendingBanners];
      this.pendingBanners = [];
      for (const banner of queued) {
        try {
          listener(banner);
        } catch (_) {}
      }
    }
    return () => {
      this.inAppNotificationListeners.delete(listener);
    };
  }

  public onInAppNotification(listener: (state: InAppNotificationState) => void): () => void {
    return FeeddoInternal.onInAppNotification(listener);
  }

  public static onClearNotifications(listener: () => void): () => void {
    this.clearNotificationsListeners.add(listener);
    return () => {
      this.clearNotificationsListeners.delete(listener);
    };
  }

  private static modalNavigationCounter = 0;

  public static setModalState(state: Partial<ModalState>): void {
    const nextNavId =
      state.visible === true
        ? ++this.modalNavigationCounter
        : this.currentModalState.navigationId;
    this.currentModalState = {
      ...this.currentModalState,
      ...state,
      navigationId: nextNavId,
    };
    this.modalStateListeners.forEach((l) => {
      try {
        l(this.currentModalState);
      } catch (_) {}
    });
  }

  public setModalState(state: Partial<ModalState>): void {
    FeeddoInternal.setModalState(state);
  }

  public static showInAppNotificationBanner(state: InAppNotificationState): void {
    if (this.inAppNotificationListeners.size === 0) {
      this.pendingBanners.push(state);
      return;
    }
    this.inAppNotificationListeners.forEach((l) => {
      try {
        l(state);
      } catch (_) {}
    });
  }

  public showInAppNotificationBanner(state: InAppNotificationState): void {
    FeeddoInternal.showInAppNotificationBanner(state);
  }

  public static clearAllNotifications(): void {
    this.pendingBanners = [];
    this.clearNotificationsListeners.forEach((l) => {
      try {
        l();
      } catch (_) {}
    });
  }

  public static async init(options: {
    apiKey: string;
    externalUserId?: string;
    userName?: string;
    email?: string;
    userSegment?: string;
    subscriptionStatus?: string;
    customAttributes?: Record<string, any>;
    isInAppNotificationOn?: boolean;
    theme?: FeeddoTheme;
    notificationDuration?: number;
    pushToken?: string;
    pushProvider?: FeeddoPushProviderType;
    storageAdapter?: StorageAdapter;
  }): Promise<InitResult> {
    if (options.storageAdapter) {
      StorageHelper.setStorageAdapter(options.storageAdapter);
    }

    await StorageHelper.recordFirstAppOpenAt();
    await DeviceInfoHelper.loadDeviceInfo().catch(() => {});

    if (!this._instance || this._instance.apiService.apiKey !== options.apiKey) {
      if (this._instance) {
        this._instance.cleanupResources();
      }
      this._instance = new FeeddoInternal(options.apiKey);
    }

    const inst = this._instance;
    inst._isInAppNotificationOn = options.isInAppNotificationOn ?? true;
    inst._notificationTheme = options.theme ?? FeeddoTheme.dark();
    if (options.notificationDuration !== undefined) {
      inst._notificationDuration = options.notificationDuration;
    }

    // Check if user identity or attributes changed
    const existingExtId = await StorageHelper.getExternalUserId();
    const existingName = await StorageHelper.getUserName();
    const existingEmail = await StorageHelper.getEmail();
    const existingPush = await StorageHelper.getPendingPushToken();

    const hasChanges =
      (options.externalUserId !== undefined && options.externalUserId !== existingExtId) ||
      (options.userName !== undefined && options.userName !== existingName) ||
      (options.email !== undefined && options.email !== existingEmail) ||
      (options.pushToken !== undefined && options.pushToken !== existingPush);

    if (hasChanges) {
      await StorageHelper.setSyncedWithBackend(false);
    }

    // Save locally
    await StorageHelper.saveUserData({
      externalUserId: options.externalUserId,
      userName: options.userName,
      email: options.email,
      userSegment: options.userSegment,
      subscriptionStatus: options.subscriptionStatus,
      customAttributes: options.customAttributes,
    });

    if (options.pushToken) {
      await StorageHelper.savePendingPushToken(options.pushToken, options.pushProvider);
      if (Platform.OS === 'android') {
        getFeeddoNativeModule()
          ?.createNotificationChannel(
            'feeddo_notifications_channel',
            'Feeddo Notifications',
            'Feeddo notifications for support messages and community updates'
          )
          .catch(() => {});
      }
    }

    const localUserId = await StorageHelper.getOrCreateLocalUserId();
    inst._cachedUserId = localUserId;
    inst.webSocketService.setUserId(localUserId);

    // Setup real-time notification listener for WebSocket chat messages
    if (inst._isInAppNotificationOn) {
      inst.setupNotificationListener();
    } else {
      inst.conversationService.onNewMessage = undefined;
    }

    const pendingTap = this.pendingNotificationTap;
    this.pendingNotificationTap = null;

    // Check for unread notifications if active conversation exists (3s timeout matching Flutter)
    let recentConv: Conversation | undefined;
    const hasActiveConv = await StorageHelper.hasActiveConversation();
    if (hasActiveConv && inst._isInAppNotificationOn) {
      try {
        const unreadData: UnreadData | null = await inst.apiService.getUnreadData(localUserId, 3000);
        if (unreadData) {
          await StorageHelper.setHasActiveConversation(unreadData.hasActiveConversation);
          if (unreadData.recentConversation) {
            recentConv = unreadData.recentConversation;
            inst._recentConversation = recentConv;
            inst.conversationService.updateConversation(recentConv);

            if (recentConv.unreadMessages > 0 && !pendingTap) {
              inst.showInAppNotificationBanner({
                visible: true,
                title: recentConv.displayName || inst.chatBotName,
                body: recentConv.lastMessagePreview || '',
                timestamp: recentConv.lastMessageAt,
                theme: inst._notificationTheme,
                duration: inst._notificationDuration,
                onTap: () => {
                  inst.setModalState({
                    visible: true,
                    initialScreen: 'chat',
                    initialConversation: recentConv,
                    theme: inst._notificationTheme,
                  });
                },
              });
            }
          }
          if (unreadData.unreadMessageCount > inst.conversationService.unreadMessageCount) {
            inst.conversationService.setTotalUnreadCount(unreadData.unreadMessageCount);
          }
        }
      } catch (_) {}
    }

    if (pendingTap) {
      await inst.handleNotificationTap(pendingTap.data, pendingTap.theme).catch(() => {});
    }

    return {
      userId: localUserId,
      recentConversation: recentConv,
      hasUnreadMessages: Boolean(recentConv && recentConv.unreadMessages > 0),
    };
  }

  public async ensureUserInitialized(): Promise<string> {
    if (this.initLock) {
      return await this.initLock;
    }

    this.initLock = this.performUserSync();
    try {
      const id = await this.initLock;
      return id;
    } finally {
      this.initLock = null;
    }
  }

  private async performUserSync(): Promise<string> {
    const isSynced = await StorageHelper.isSyncedWithBackend();
    if (!this._cachedUserId) {
      this._cachedUserId = await StorageHelper.getUserId();
    }

    if (isSynced && this._cachedUserId && this._cachedUserId.length > 0) {
      this.webSocketService.setUserId(this._cachedUserId);
      return this._cachedUserId;
    }

    const id = await this.upsertUser();
    this.webSocketService.setUserId(id);
    return id;
  }

  private async upsertUser(params?: Partial<EndUser>): Promise<string> {
    if (!this._cachedUserId) {
      this._cachedUserId = await StorageHelper.getUserId();
    }

    const externalUserId =
      params?.externalUserId ?? (await StorageHelper.getExternalUserId()) ?? undefined;
    const userName = params?.userName ?? (await StorageHelper.getUserName()) ?? undefined;
    const email = params?.email ?? (await StorageHelper.getEmail()) ?? undefined;
    const userSegment =
      params?.userSegment ?? (await StorageHelper.getUserSegment()) ?? undefined;
    const subscriptionStatus =
      params?.subscriptionStatus ?? (await StorageHelper.getSubscriptionStatus()) ?? undefined;
    const customAttributes =
      params?.customAttributes ?? (await StorageHelper.getCustomAttributes()) ?? undefined;

    let pushToken = params?.pushToken;
    let pushProvider = params?.pushProvider;
    if (!pushToken) {
      pushToken = (await StorageHelper.getPendingPushToken()) ?? undefined;
      const prov = await StorageHelper.getPendingPushProvider();
      if (prov) pushProvider = prov as FeeddoPushProviderType;
    }

    const firstSeenAt = (await StorageHelper.getFirstAppOpenAt()) ?? undefined;
    const deviceInfo = await DeviceInfoHelper.loadDeviceInfo();

    const endUser: EndUser = {
      userId: this._cachedUserId ?? undefined,
      externalUserId,
      userName,
      email,
      platform: deviceInfo.platform,
      deviceModel: deviceInfo.deviceModel,
      osVersion: deviceInfo.osVersion,
      appVersion: deviceInfo.appVersion,
      userSegment,
      subscriptionStatus,
      customAttributes,
      pushToken,
      pushProvider,
      firstSeenAt,
    };

    const res = await this.apiService.upsertEndUser(endUser);
    this._cachedUserId = res.userId;

    if (res.recentConversation) {
      try {
        this._recentConversation = parseConversation(res.recentConversation);
        this.conversationService.updateConversation(this._recentConversation);
        if (this._recentConversation.status !== 'resolved') {
          await StorageHelper.setHasActiveConversation(true);
        }
      } catch (_) {}
    }

    await StorageHelper.saveUserId(res.userId);
    await StorageHelper.saveUserData({
      externalUserId: externalUserId ?? res.externalUserId,
      userName,
      email,
      userSegment,
      subscriptionStatus,
      customAttributes,
    });
    await StorageHelper.setSyncedWithBackend(true);

    return res.userId;
  }

  public async updateUser(data: {
    externalUserId?: string;
    userName?: string;
    email?: string;
    userSegment?: string;
    subscriptionStatus?: string;
    customAttributes?: Record<string, any>;
    pushToken?: string;
    pushProvider?: FeeddoPushProviderType;
  }): Promise<string> {
    await StorageHelper.saveUserData(data);
    if (data.pushToken) {
      await StorageHelper.savePendingPushToken(data.pushToken, data.pushProvider);
    }

    const isSynced = await StorageHelper.isSyncedWithBackend();
    if (isSynced) {
      return await this.upsertUser(data);
    } else {
      if (!this._cachedUserId) {
        this._cachedUserId = await StorageHelper.getOrCreateLocalUserId();
      }
      return this._cachedUserId;
    }
  }

  public async registerPushToken(
    pushToken: string,
    pushProvider: FeeddoPushProviderType
  ): Promise<void> {
    await StorageHelper.savePendingPushToken(pushToken, pushProvider);
    if (Platform.OS === 'android') {
      getFeeddoNativeModule()
        ?.createNotificationChannel(
          'feeddo_notifications_channel',
          'Feeddo Notifications',
          'Feeddo notifications for support messages and community updates'
        )
        .catch(() => {});
    }
    const isSynced = await StorageHelper.isSyncedWithBackend();
    if (isSynced) {
      try {
        await this.upsertUser({ pushToken, pushProvider });
      } catch (e) {
        console.warn('Feeddo: Failed to register push token:', e);
      }
    }
  }

  private setupNotificationListener(): void {
    this.conversationService.onNewMessage = (conversation) => {
      if (this.conversationService.activeConversationId === conversation.id) {
        return;
      }

      if (!this._isInAppNotificationOn || conversation.unreadMessages === 0) {
        return;
      }

      const dedupKey = buildNotificationDedupKey(
        {
          type: 'chat_message',
          conversationId: conversation.id,
          body: conversation.lastMessagePreview,
        },
        conversation.lastMessagePreview
      );
      if (dedupKey && !this.notificationDeduplicator.markIfNew(dedupKey)) {
        return;
      }

      this.showInAppNotificationBanner({
        visible: true,
        title: conversation.displayName || this.chatBotName,
        body: conversation.lastMessagePreview || '',
        timestamp: conversation.lastMessageAt,
        data: { type: 'chat_message', conversationId: conversation.id },
        theme: this._notificationTheme,
        duration: this._notificationDuration,
        onTap: () => {
          this.setModalState({
            visible: true,
            initialScreen: 'chat',
            initialConversation: conversation,
            theme: this._notificationTheme,
          });
        },
      });
    };
  }

  private handleWebSocketNotification(data: Record<string, any>): void {
    if (data.type !== 'notification') return;

    this.notificationListeners.forEach((l) => {
      try {
        l(data);
      } catch (_) {}
    });

    if (!this._isInAppNotificationOn) return;

    const title = stringValue(data.title) || this.chatBotName;
    const body = stringValue(data.body) || '';
    const payloadData =
      data.data && typeof data.data === 'object' ? (data.data as Record<string, any>) : undefined;

    this.showInAppNotification({
      title,
      message: body,
      data: payloadData,
      theme: this._notificationTheme,
      duration: this._notificationDuration,
    });
  }

  public showInAppNotification(options: {
    title: string;
    message: string;
    data?: Record<string, any>;
    theme?: FeeddoTheme;
    duration?: number;
  }): void {
    const normalized = options.data ? normalizeNotificationPayload(options.data) : undefined;
    const convId = normalized ? stringValue(normalized.conversationId) : undefined;
    const type = normalized ? stringValue(normalized.type) : undefined;

    if (convId && (!type || type === 'chat_message' || type === 'new_message')) {
      const activeId = this.conversationService.activeConversationId;
      if (activeId && activeId === convId) {
        return;
      }
    }

    if (normalized) {
      const dedupKey = buildNotificationDedupKey(normalized, options.message);
      if (dedupKey && !this.notificationDeduplicator.markIfNew(dedupKey)) {
        return;
      }
    }

    this.showInAppNotificationBanner({
      visible: true,
      title: options.title,
      body: options.message,
      timestamp: Date.now(),
      data: normalized ?? options.data,
      theme: options.theme ?? this._notificationTheme,
      duration: options.duration ?? this._notificationDuration,
      onTap: () => {
        if (normalized ?? options.data) {
          this.handleNotificationTap(normalized ?? options.data!, options.theme);
        }
      },
    });
  }

  public handleForegroundNotification(
    rawData: Record<string, any>,
    options?: {
      title?: string;
      message?: string;
      theme?: FeeddoTheme;
    }
  ): void {
    try {
      const normalized = normalizeNotificationPayload(rawData);
      const convId = stringValue(normalized.conversationId);
      const type = stringValue(normalized.type);
      const activeId = this.conversationService.activeConversationId;
      const isViewingActiveChat = Boolean(
        convId &&
          activeId === convId &&
          (!type || type === 'chat_message' || type === 'new_message')
      );

      const notifTitle =
        stringValue(options?.title) ?? stringValue(normalized.title) ?? this.chatBotName;
      const notifBody = stringValue(options?.message) ?? stringValue(normalized.body) ?? '';

      const dedupKey = buildNotificationDedupKey(normalized, notifBody);
      const isDuplicate = dedupKey ? !this.notificationDeduplicator.markIfNew(dedupKey) : false;

      if (!isDuplicate && !isViewingActiveChat) {
        if (convId && (!type || type === 'chat_message' || type === 'new_message')) {
          this.conversationService.incrementUnreadCount(convId);
        } else {
          const badge = intValue(normalized.badge);
          if (badge !== undefined) {
            this.conversationService.setTotalUnreadCount(badge);
          }
        }
      }

      if (isViewingActiveChat || isDuplicate || !this._isInAppNotificationOn) {
        return;
      }

      this.showInAppNotificationBanner({
        visible: true,
        title: notifTitle,
        body: notifBody,
        timestamp: Date.now(),
        data: normalized,
        theme: options?.theme ?? this._notificationTheme,
        duration: this._notificationDuration,
        onTap: () => {
          this.handleNotificationTap(normalized, options?.theme);
        },
      });
    } catch (e) {
      console.warn('Feeddo: Error handling foreground notification:', e);
    }
  }

  public static queueOrHandleNotificationTap(
    data: Record<string, any>,
    theme?: FeeddoTheme
  ): Promise<void> {
    if (!this.isInitialized) {
      this.pendingNotificationTap = { data, theme };
      return Promise.resolve();
    }
    return this.instance.handleNotificationTap(data, theme);
  }

  public async handleNotificationTap(
    rawData: Record<string, any>,
    theme?: FeeddoTheme
  ): Promise<void> {
    const normalized = normalizeNotificationPayload(rawData);
    try {
      await this.ensureUserInitialized();
    } catch (e) {
      console.warn('Feeddo: Failed to sync user before notification tap:', e);
    }

    const type = stringValue(normalized.type);
    const effectiveTheme = theme ?? this._notificationTheme;

    if (isTaskNotification(type, normalized)) {
      const taskId = stringValue(normalized.taskId);
      if (taskId) {
        this.setModalState({
          visible: true,
          initialScreen: 'tasks',
          initialTaskId: taskId,
          theme: effectiveTheme,
        });
      } else {
        this.setModalState({
          visible: true,
          initialScreen: 'tasks',
          initialTaskId: undefined,
          theme: effectiveTheme,
        });
      }
    } else if (isConversationNotification(type, normalized)) {
      const conversationId = stringValue(normalized.conversationId);
      if (conversationId) {
        if (this.conversationService.activeConversationId === conversationId) {
          return;
        }
        try {
          const conv = await this.apiService.getConversation(conversationId);
          this.setModalState({
            visible: true,
            initialScreen: 'chat',
            initialConversation: conv,
            initialTaskId: undefined,
            theme: effectiveTheme,
          });
        } catch (e) {
          console.warn('Feeddo: Failed to load conversation:', e);
        }
      } else {
        this.setModalState({
          visible: true,
          initialScreen: 'home',
          initialTaskId: undefined,
          theme: effectiveTheme,
        });
      }
    }
  }

  public async getHomeData(): Promise<HomeData> {
    await this.ensureUserInitialized();
    if (!this.userId) {
      throw new Error('User not identified');
    }
    const homeData = await this.apiService.getHomeData(this.userId);
    if (homeData.chatbotName) {
      this._chatBotName = homeData.chatbotName;
    }
    if (homeData.recentConversation && homeData.recentConversation.status !== 'resolved') {
      await StorageHelper.setHasActiveConversation(true);
    } else {
      await StorageHelper.setHasActiveConversation(false);
    }
    return homeData;
  }

  public static async getConversations(userId?: string): Promise<Conversation[]> {
    const inst = FeeddoInternal.instance;
    await inst.ensureUserInitialized();
    const targetUserId = userId ?? inst.userId;
    if (!targetUserId) throw new Error('User not identified');
    await inst.conversationService.loadConversations(targetUserId);
    return inst.conversationService.conversations;
  }

  public static async createConversation(options?: {
    agentName?: string;
  }): Promise<Conversation> {
    const inst = FeeddoInternal.instance;
    await inst.ensureUserInitialized();
    if (!inst.userId) throw new Error('User not identified');
    const conv = await inst.conversationService.createConversation(
      inst.userId,
      options?.agentName ?? 'support_agent'
    );
    await StorageHelper.setHasActiveConversation(true);
    return conv;
  }

  public async getTickets(): Promise<Ticket[]> {
    await this.ensureUserInitialized();
    if (!this.userId) throw new Error('User not identified');
    return await this.apiService.getTickets(this.userId);
  }

  public async getTicket(ticketId: string): Promise<Ticket> {
    await this.ensureUserInitialized();
    return await this.apiService.getTicket(ticketId, this.userId ?? undefined);
  }

  public async addTaskComment(
    taskId: string,
    content: string,
    options?: { attachments?: Array<Record<string, any>> }
  ): Promise<TaskComment> {
    await this.ensureUserInitialized();
    return await this.apiService.addTaskComment(taskId, content, {
      userId: this.userId ?? undefined,
      attachments: options?.attachments,
    });
  }

  public async voteTask(
    taskId: string,
    voteType: string
  ): Promise<{ success: boolean; upvoteCount?: number }> {
    await this.ensureUserInitialized();
    return await this.apiService.voteTask(taskId, voteType, {
      userId: this.userId ?? undefined,
    });
  }

  public async connectWebSocket(conversationId?: string): Promise<void> {
    const id = await this.ensureUserInitialized();
    this.webSocketService.setUserId(id);
    await this.webSocketService.connect(id, conversationId);
  }

  public disconnectWebSocket(): void {
    this.webSocketService.disconnect();
  }

  private cleanupResources(): void {
    this.conversationService.onNewMessage = undefined;
    this.unsubscribeWsNotifications?.();
    this.unsubscribeConvUnread?.();
    this.notificationListeners.clear();
    this.notificationDeduplicator.clear();
    this.disconnectWebSocket();
    this.webSocketService.dispose();
    this.conversationService.dispose();
  }

  public static dispose(): void {
    if (this._instance) {
      this._instance.cleanupResources();
      this._instance = null;
    }
    this.pendingNotificationTap = null;
    this.clearAllNotifications();
    this.setModalState({
      visible: false,
      initialScreen: 'home',
      initialConversation: null,
      initialChatMessage: undefined,
      initialTaskId: undefined,
    });
    this.notifyUnreadListeners(0);
  }
}
