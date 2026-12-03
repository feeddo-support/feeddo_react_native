import { DesktopConstraints, FeeddoInternal } from './FeeddoClient';
import { FeeddoTheme } from './theme/FeeddoTheme';
import { FeeddoPushProviderType } from './models/PushProvider';
import { StorageAdapter, StorageHelper } from './utils/StorageHelper';
import { Conversation } from './models/Conversation';

/**
 * Feeddo SDK - AI-powered customer support and feedback for React Native (iOS & Android)
 */
export class Feeddo {
  /**
   * Initialize Feeddo SDK and create/update user
   *
   * Call this method at app startup or when user data changes.
   * Automatically handles user ID management, device info collection,
   * and in-app notifications.
   *
   * Returns the created or cached user ID.
   */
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
  }): Promise<string> {
    const result = await FeeddoInternal.init(options);
    return result.userId;
  }

  /**
   * Open the Feeddo support home screen modal
   */
  public static show(options?: {
    theme?: FeeddoTheme;
    useSmallWindowOnDesktop?: boolean;
    desktopConstraints?: DesktopConstraints;
  }): void {
    if (FeeddoInternal.isInitialized) {
      FeeddoInternal.instance.ensureUserInitialized().catch(() => {});
      FeeddoInternal.instance.connectWebSocket().catch(() => {});
    }
    FeeddoInternal.setModalState({
      visible: true,
      initialScreen: 'home',
      initialConversation: null,
      initialChatMessage: undefined,
      initialTaskId: undefined,
      theme: options?.theme,
      useSmallWindowOnDesktop: options?.useSmallWindowOnDesktop ?? true,
      desktopConstraints: options?.desktopConstraints,
    });
  }

  /**
   * Open the chat screen modal directly
   */
  public static showChat(options?: {
    conversation?: Conversation | null;
    initialMessage?: string;
    theme?: FeeddoTheme;
  }): void {
    if (FeeddoInternal.isInitialized) {
      FeeddoInternal.instance.ensureUserInitialized().catch(() => {});
    }
    FeeddoInternal.setModalState({
      visible: true,
      initialScreen: 'chat',
      initialConversation: options?.conversation ?? null,
      initialChatMessage: options?.initialMessage,
      initialTaskId: undefined,
      theme: options?.theme,
    });
  }

  /**
   * Open the Community Board screen (Feature Requests & Bug Reports)
   */
  public static showCommunityBoard(options?: {
    theme?: FeeddoTheme;
    taskId?: string;
  }): void {
    if (FeeddoInternal.isInitialized) {
      FeeddoInternal.instance.ensureUserInitialized().catch(() => {});
    }
    FeeddoInternal.setModalState({
      visible: true,
      initialScreen: 'tasks',
      initialConversation: null,
      initialChatMessage: undefined,
      initialTaskId: options?.taskId,
      theme: options?.theme,
    });
  }

  /**
   * Show an in-app slide-down banner notification manually
   */
  public static showInappNotification(options: {
    title: string;
    message: string;
    data?: Record<string, any>;
    theme?: FeeddoTheme;
    duration?: number;
  }): void {
    if (!FeeddoInternal.isInitialized) {
      FeeddoInternal.showInAppNotificationBanner({
        visible: true,
        title: options.title,
        body: options.message,
        data: options.data,
        theme: options.theme,
        duration: options.duration ?? 10000,
        onTap: () => {
          if (options.data) {
            Feeddo.handleNotificationTap(options.data, { theme: options.theme });
          }
        },
      });
      return;
    }

    FeeddoInternal.instance.showInAppNotification(options);
  }

  /**
   * Handle a foreground push notification to display an in-app banner and update the unread badge,
   * suppressing the native system notification.
   */
  public static handleForegroundNotification(
    data: Record<string, any>,
    options?: {
      title?: string;
      message?: string;
      theme?: FeeddoTheme;
    }
  ): void {
    try {
      if (!FeeddoInternal.isInitialized) {
        console.warn('Feeddo: Cannot handle foreground notification before Feeddo.init()');
        return;
      }
      FeeddoInternal.instance.handleForegroundNotification(data, options);
    } catch (e) {
      console.warn('Feeddo: Error handling foreground notification:', e);
    }
  }

  /**
   * Handle notification tap action based on payload data
   */
  public static async handleNotificationTap(
    data: Record<string, any>,
    options?: { theme?: FeeddoTheme }
  ): Promise<void> {
    await FeeddoInternal.queueOrHandleNotificationTap(data, options?.theme);
  }

  /**
   * Update user information (e.g. username, email, segment, etc.)
   */
  public static async updateUser(data: {
    externalUserId?: string;
    userName?: string;
    email?: string;
    userSegment?: string;
    subscriptionStatus?: string;
    customAttributes?: Record<string, any>;
    pushToken?: string;
    pushProvider?: FeeddoPushProviderType;
  }): Promise<string> {
    return await FeeddoInternal.instance.updateUser(data);
  }

  /**
   * Register push token for the current user
   */
  public static async registerPushToken(options: {
    pushToken: string;
    pushProvider: FeeddoPushProviderType;
  }): Promise<void> {
    if (!FeeddoInternal.isInitialized) {
      await StorageHelper.savePendingPushToken(options.pushToken, options.pushProvider);
      return;
    }
    await FeeddoInternal.instance.registerPushToken(options.pushToken, options.pushProvider);
  }

  /**
   * Get conversations for the current user
   */
  public static async getConversations(options?: { userId?: string }): Promise<Conversation[]> {
    return await FeeddoInternal.getConversations(options?.userId);
  }

  /**
   * Create a new conversation
   */
  public static async createConversation(options?: {
    agentName?: string;
  }): Promise<Conversation> {
    return await FeeddoInternal.createConversation(options);
  }

  /**
   * Get current unread message count synchronously
   */
  public static get unreadMessageCount(): number {
    if (!FeeddoInternal.isInitialized) {
      return 0;
    }
    try {
      return FeeddoInternal.instance.conversationService.unreadMessageCount;
    } catch (_) {
      return 0;
    }
  }

  /**
   * Listen to real-time changes to the unread message count
   */
  public static onUnreadCountChange(listener: (count: number) => void): () => void {
    return FeeddoInternal.addUnreadCountListener(listener);
  }

  /**
   * Alias for onUnreadCountChange
   */
  public static subscribeUnreadCount(listener: (count: number) => void): () => void {
    return FeeddoInternal.addUnreadCountListener(listener);
  }

  /**
   * Dispose and cleanup Feeddo instance (e.g. on user logout)
   */
  public static dispose(): void {
    FeeddoInternal.dispose();
  }
}
