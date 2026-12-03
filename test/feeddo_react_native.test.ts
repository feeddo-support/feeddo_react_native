import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  Feeddo,
  FeeddoPushProvider,
  FeeddoPushNotificationApns,
  FeeddoTheme,
  TaskCard,
  DeviceInfoHelper,
  MediaHelper,
  StorageHelper,
  normalizeNotificationPayload,
  isFeeddoNotification,
  isTaskNotification,
  isConversationNotification,
} from '../src';
import { FeeddoInternal, ModalState, InAppNotificationState } from '../src/FeeddoClient';
import { parseTaskComment } from '../src/models/TaskComment';
import { parseMessage } from '../src/models/Message';
import { parseConversation } from '../src/models/Conversation';
import { parseTask } from '../src/models/Task';
import {
  buildChatDedupKey,
  buildNotificationDedupKey,
  NotificationDeduplicator,
} from '../src/utils/NotificationSupport';
import { ConversationService } from '../src/services/ConversationService';
import { ApiService } from '../src/services/ApiService';
import { WebSocketService } from '../src/services/WebSocketService';

interface TestHarness {
  platformOS: 'ios' | 'android';
  platformVersion: string;
  fetchHandler: ((url: string, init: any) => Promise<{ status: number; body: any }>) | null;
  nativeCore: {
    getDeviceInfo: () => Promise<any>;
    pickImage: () => Promise<any>;
    openVideoPlayer: (url: string, headers?: Record<string, string>) => Promise<boolean>;
    createNotificationChannel: (id: string, name: string, desc: string) => Promise<boolean>;
    getInitialNotification: () => Promise<any>;
  };
  nativeApns: {
    initialize: (autoRegister: boolean) => Promise<any>;
    requestNotificationPermissions: (options: any) => Promise<any>;
    getNotificationSettings: () => Promise<any>;
    getDeviceToken: () => Promise<string | null>;
    getInitialNotification: () => Promise<any>;
    registerForRemoteNotifications: () => Promise<string | null>;
    unregisterForRemoteNotifications: () => Promise<boolean>;
    setForegroundNotificationPresentationOptions: (options: any) => Promise<boolean>;
  };
  emitApnsEvent: (eventName: string, payload: any) => void;
  wsInstances: Array<any>;
  openedUrls: string[];
  storageMap: Map<string, string>;
  reset: () => void;
}

const harness = (globalThis as any).__feeddoTestHarness as TestHarness;

function setupDefaultApi(options?: {
  userId?: string;
  unreadMessageCount?: number;
  conversations?: Array<Record<string, any>>;
}) {
  const userId = options?.userId ?? 'user-1';
  const unreadMessageCount = options?.unreadMessageCount ?? 0;
  const conversations = options?.conversations ?? [];
  const calls: Array<{ method: string; url: string; body?: any }> = [];

  harness.fetchHandler = async (url, init) => {
    const method = (init?.method || 'GET').toUpperCase();
    const parsedBody = init?.body ? JSON.parse(init.body) : undefined;
    calls.push({ method, url, body: parsedBody });

    if (url.endsWith('/api/end-users/upsert')) {
      return {
        status: 200,
        body: {
          success: true,
          userId,
          chatBotName: 'Support Bot',
        },
      };
    }

    if (url.includes('/end-users/unread')) {
      return {
        status: 200,
        body: {
          success: true,
          hasActiveConversation: conversations.length > 0,
          unreadMessageCount,
          recentConversation: conversations[0] ?? null,
        },
      };
    }

    if (url.includes('/api/conversations?') && method === 'GET') {
      return {
        status: 200,
        body: {
          success: true,
          conversations,
        },
      };
    }

    if (url.match(/\/api\/conversations\/[^/?]+$/) && method === 'GET') {
      const convId = url.split('/').pop()!;
      const found = conversations.find((c) => c.id === convId) ?? {
        id: convId,
        app_id: 'app-1',
        status: 'active',
        unread_messages: 0,
        started_at: 1700000000000,
        last_message_at: 1700000000000,
      };
      return {
        status: 200,
        body: {
          success: true,
          conversation: found,
        },
      };
    }

    if (url.endsWith('/api/conversations') && method === 'POST') {
      return {
        status: 200,
        body: {
          success: true,
          conversationId: 'conv-created-1',
        },
      };
    }

    return {
      status: 200,
      body: { success: true },
    };
  };

  return calls;
}

describe('Feeddo React Native SDK Parity', () => {
  beforeEach(() => {
    harness.reset();
    Feeddo.dispose();
    FeeddoPushNotificationApns.instance.dispose();
    StorageHelper.setStorageAdapter(null);
    MediaHelper.setCustomMediaPicker(null);
  });

  afterEach(() => {
    Feeddo.dispose();
    FeeddoPushNotificationApns.instance.dispose();
    MediaHelper.setCustomMediaPicker(null);
  });

  it('supports both uppercase and lowercase FeeddoPushProvider constants', () => {
    assert.equal(FeeddoPushProvider.FCM, 'fcm');
    assert.equal(FeeddoPushProvider.fcm, 'fcm');
    assert.equal(FeeddoPushProvider.APNS, 'apns');
    assert.equal(FeeddoPushProvider.apns, 'apns');
    assert.equal(FeeddoPushProvider.ONESIGNAL, 'onesignal');
    assert.equal(FeeddoPushProvider.onesignal, 'onesignal');
  });

  it('parses TaskComment, Message, Conversation, and Task models accurately', () => {
    const comment = parseTaskComment({
      id: 'c-1',
      content: 'Looks fixed',
      user_type: 'developer',
      author_name: 'Alex',
      created_at: 1700000001000,
      has_attachments: 1,
      attachments: JSON.stringify([{ type: 'image', url: 'https://cdn.example/img.png' }]),
    });
    assert.equal(comment.hasAttachments, true);
    assert.equal(comment.attachments?.length, 1);
    assert.equal(comment.userType, 'developer');
    assert.equal(comment.authorName, 'Alex');

    const message = parseMessage({
      id: 'm-1',
      conversation_id: 'conv-1',
      role: 'assistant',
      content: 'Hello',
      has_attachments: 1,
      attachments: JSON.stringify([{ type: 'video', url: 'https://cdn.example/vid.mp4' }]),
      created_at: 1700000002000,
      display_name: 'Feeddo AI',
    });
    assert.equal(message.conversationId, 'conv-1');
    assert.equal(message.hasAttachments, true);
    assert.equal(message.attachments[0].type, 'video');
    assert.equal(message.displayName, 'Feeddo AI');

    const conv = parseConversation({
      id: 'conv-1',
      app_id: 'app-1',
      status: 'active',
      display_name: 'Support',
      last_message_preview: '**Need help**',
      unread_messages: 3,
      has_ticket: 1,
      has_task: 0,
      started_at: 1700000000000,
      last_message_at: 1700000005000,
    });
    assert.equal(conv.unreadMessages, 3);
    assert.equal(conv.hasTicket, true);
    assert.equal(conv.hasTask, false);

    const task = parseTask({
      id: 'task-1',
      title: 'Dark mode',
      description: 'Add dark mode toggle',
      status: 'open',
      priority: 'high',
      type: 'feature',
      upvote_count: 14,
      comment_count: 2,
      my_vote: 'up',
      is_owner: 1,
      comments: [],
    });
    assert.equal(task.upvoteCount, 14);
    assert.equal(task.myVote, 'up');
    assert.equal(task.isOwner, true);
  });

  it('normalizes APNs, FCM, and Feeddo payloads and deduplicates in sliding window', () => {
    const apnsRaw = {
      aps: {
        alert: { title: 'Task Updated', body: 'Status changed to Done' },
        badge: 1,
      },
      data: JSON.stringify({
        type: 'task_status_changed',
        task_id: 'task-42',
      }),
    };

    const normalized = normalizeNotificationPayload(apnsRaw);
    assert.equal(normalized.title, 'Task Updated');
    assert.equal(normalized.body, 'Status changed to Done');
    assert.equal(normalized.type, 'task_status_changed');
    assert.equal(normalized.taskId, 'task-42');
    assert.equal(isTaskNotification(normalized.type, normalized), true);
    assert.equal(isConversationNotification(normalized.type, normalized), false);
    assert.equal(isFeeddoNotification(normalized), true);

    const fcmChat = normalizeNotificationPayload({
      notification: { title: 'New message', body: 'Hi there!' },
      data: { type: 'new_message', conversation_id: 'conv-99', messageId: 'msg-7' },
    });
    assert.equal(fcmChat.conversationId, 'conv-99');
    assert.equal(isConversationNotification(fcmChat.type, fcmChat), true);
    assert.equal(isFeeddoNotification(fcmChat), true);

    let now = 1000;
    const dedup = new NotificationDeduplicator(15000, () => now);
    const key1 = buildChatDedupKey('conv-99', 'Hi there!');
    const key2 = buildNotificationDedupKey(fcmChat, 'Hi there!')!;
    assert.equal(key1, key2);
    assert.equal(dedup.markIfNew(key1), true);
    now += 5000;
    assert.equal(dedup.markIfNew(key1), false);
    now += 11000;
    assert.equal(dedup.markIfNew(key1), true);
  });

  it('loads native device info and forwards video headers & media picking', async () => {
    const info = await DeviceInfoHelper.loadDeviceInfo();
    assert.equal(info.platform, 'ios');
    assert.equal(info.deviceModel, 'iPhone16,1');
    assert.equal(info.appVersion, '2.1.0');
    assert.equal(DeviceInfoHelper.getDeviceInfo().packageName, 'dev.feeddo.example');
    assert.equal(DeviceInfoHelper.getCountryCode(), 'US');

    const picked = await MediaHelper.pickImage();
    assert.equal(picked?.name, 'photo.jpg');

    let capturedHeaders: Record<string, string> | undefined;
    harness.nativeCore.openVideoPlayer = async (_url, headers) => {
      capturedHeaders = headers;
      return true;
    };
    await MediaHelper.openVideoPlayer('https://api.feeddo.dev/media/123.mp4', 'secret-api-key');
    assert.deepEqual(capturedHeaders, { 'x-api-key': 'secret-api-key' });
  });

  it('bridges FeeddoPushNotificationApns events to Feeddo and safely no-ops on Android', async () => {
    const calls = setupDefaultApi({ userId: 'user-apns' });
    await Feeddo.init({ apiKey: 'fk_test_apns' });

    const openedPayloads: Array<Record<string, any>> = [];
    const foregroundPayloads: Array<Record<string, any>> = [];
    const receivedTokens: string[] = [];

    const subscription = FeeddoPushNotificationApns.instance.attachToFeeddo({
      onToken: async (token) => {
        receivedTokens.push(token);
        await Feeddo.registerPushToken({
          pushToken: token,
          pushProvider: FeeddoPushProvider.apns,
        });
      },
      onNotificationTap: (payload) => {
        openedPayloads.push(payload);
      },
      onForegroundNotification: (payload) => {
        foregroundPayloads.push(payload);
      },
    });

    const initResult = await FeeddoPushNotificationApns.instance.initialize();
    assert.equal(initResult.token, 'apns-token-123');
    assert.deepEqual(receivedTokens, ['apns-token-123']);
    await new Promise((r) => setTimeout(r, 10));

    // Lazy init caches token locally until backend sync is triggered
    assert.equal(await StorageHelper.getPendingPushToken(), 'apns-token-123');
    assert.equal(await StorageHelper.getPendingPushProvider(), 'apns');

    // First backend action syncs user including cached APNs token
    await Feeddo.getConversations();
    const upsertCalls = calls.filter((c) => c.url.endsWith('/api/end-users/upsert'));
    assert.equal(upsertCalls.length, 1);
    assert.equal(upsertCalls[0].body.pushToken, 'apns-token-123');
    assert.equal(upsertCalls[0].body.pushProvider, 'apns');

    // Duplicate same token event should not hit backend twice
    harness.emitApnsEvent('FeeddoApnsToken', 'apns-token-123');
    await new Promise((r) => setTimeout(r, 10));
    const upsertCallsAfterDup = calls.filter((c) => c.url.endsWith('/api/end-users/upsert'));
    assert.equal(upsertCallsAfterDup.length, upsertCalls.length);

    // Rotated new token event once synced DOES sync immediately
    harness.emitApnsEvent('FeeddoApnsToken', 'apns-token-456');
    await new Promise((r) => setTimeout(r, 10));
    const upsertCallsAfterRotate = calls.filter((c) => c.url.endsWith('/api/end-users/upsert'));
    assert.equal(upsertCallsAfterRotate.length, 2);
    assert.equal(upsertCallsAfterRotate[1].body.pushToken, 'apns-token-456');

    // Foreground and tap events
    harness.emitApnsEvent('FeeddoApnsForegroundNotification', {
      type: 'chat_message',
      conversationId: 'conv-99',
      title: 'Agent',
      body: 'Reply',
    });
    harness.emitApnsEvent('FeeddoApnsNotificationOpened', {
      type: 'task_comment',
      task_id: 'task-88',
    });
    assert.equal(foregroundPayloads.length, 1);
    assert.equal(openedPayloads[0].taskId, 'task-88');

    subscription.cancel();
    FeeddoPushNotificationApns.instance.dispose();

    // Verify safe no-op on Android
    harness.platformOS = 'android';
    const androidInit = await FeeddoPushNotificationApns.instance.initialize();
    assert.deepEqual(androidInit, {});
    const androidPerm = await FeeddoPushNotificationApns.instance.requestNotificationPermissions();
    assert.equal(androidPerm, false);
  });

  it('tracks ConversationService unread counts & WebSocket new messages accurately', async () => {
    const api = new ApiService('https://api.feeddo.dev/api', 'fk_test');
    const ws = new WebSocketService('https://api.feeddo.dev/api', 'fk_test');
    const convService = new ConversationService(api, ws);

    const notifications: Array<string> = [];
    const unreadValues: number[] = [];
    convService.onNewMessage = (conv) => notifications.push(conv.id);
    convService.onUnreadCountChange((count) => unreadValues.push(count));

    setupDefaultApi({
      userId: 'user-1',
      conversations: [
        {
          id: 'conv-1',
          app_id: 'app-1',
          status: 'active',
          unread_messages: 1,
          started_at: 1700000000000,
          last_message_at: 1700000000000,
        },
      ],
    });

    await convService.loadConversations('user-1');
    assert.equal(convService.unreadMessageCount, 1);

    await ws.connect('user-1', 'conv-1');
    const wsClient = harness.wsInstances[0];
    assert.ok(wsClient);
    wsClient.triggerOpen();

    // New message for inactive conversation increments count and triggers onNewMessage
    wsClient.triggerMessage({
      id: 'm-200',
      conversationId: 'conv-2',
      role: 'assistant',
      content: 'We checked your ticket',
      createdAt: 1700000010000,
    });
    assert.equal(convService.unreadMessageCount, 2);
    assert.deepEqual(notifications, ['conv-2']);

    // Active conversation marks conv-1 read (2 -> 1) and ignores new unread increment for active conv-1
    convService.setActiveConversationId('conv-1');
    wsClient.triggerMessage({
      id: 'm-201',
      conversationId: 'conv-1',
      role: 'assistant',
      content: 'Active reply',
      createdAt: 1700000020000,
    });
    assert.equal(convService.unreadMessageCount, 1);
    assert.equal(unreadValues[unreadValues.length - 1], 1);

    convService.dispose();
    ws.dispose();
  });

  it('handles foreground deduplication, active-chat suppression, cold-launch taps, and dispose', async () => {
    const banners: InAppNotificationState[] = [];
    const modals: ModalState[] = [];
    const unreadEvents: number[] = [];

    const unsubBanner = FeeddoInternal.onInAppNotification((b) => banners.push(b));
    const unsubModal = FeeddoInternal.onModalStateChange((m) => modals.push(m));
    const unsubUnread = Feeddo.onUnreadCountChange((c) => unreadEvents.push(c));

    // Tap received BEFORE Feeddo.init must queue and replay once initialized
    await Feeddo.handleNotificationTap({
      type: 'task_status_changed',
      task_id: 'task-cold-77',
    });

    // Returning user has cached active conversation before startup
    await StorageHelper.setHasActiveConversation(true);
    setupDefaultApi({ userId: 'user-tap', unreadMessageCount: 1 });
    await Feeddo.init({ apiKey: 'fk_test_tap' });

    const taskModal = modals.find((m) => m.visible && m.initialScreen === 'tasks');
    assert.ok(taskModal, 'Cold launch notification tap should open tasks screen after init');
    assert.equal(taskModal?.initialTaskId, 'task-cold-77');
    assert.equal(Feeddo.unreadMessageCount, 1);

    // Close modal so activeConversationId is null
    FeeddoInternal.setModalState({ visible: false });
    assert.equal(FeeddoInternal.instance.conversationService.activeConversationId, null);

    // Foreground push arrives -> displays banner & increments unread count
    Feeddo.handleForegroundNotification({
      type: 'new_message',
      conversationId: 'conv-fg-1',
      title: 'Support',
      body: 'Hello from agent',
    });
    assert.equal(banners.length, 1);
    assert.equal(banners[0].body, 'Hello from agent');
    assert.equal(Feeddo.unreadMessageCount, 2);

    // Duplicate foreground push within 15s -> ignored
    Feeddo.handleForegroundNotification({
      type: 'new_message',
      conversationId: 'conv-fg-1',
      title: 'Support',
      body: 'Hello from agent',
    });
    assert.equal(banners.length, 1);
    assert.equal(Feeddo.unreadMessageCount, 2);

    // Active chat marks conv-fg-1 read (2 -> 1) and suppresses incoming foreground push for it
    FeeddoInternal.instance.conversationService.setActiveConversationId('conv-fg-1');
    FeeddoInternal.setModalState({
      visible: true,
      initialScreen: 'chat',
      initialConversation: {
        id: 'conv-fg-1',
        appId: 'app-1',
        status: 'active',
        autoReply: true,
        startedAt: 0,
        lastMessageAt: 0,
        tags: [],
        customData: {},
        unreadMessages: 0,
        hasTicket: false,
        hasTask: false,
      },
    });
    Feeddo.handleForegroundNotification({
      type: 'new_message',
      conversationId: 'conv-fg-1',
      title: 'Support',
      body: 'Another message while active',
    });
    assert.equal(banners.length, 1);
    assert.equal(Feeddo.unreadMessageCount, 1);

    // Tapping a notification for the already-active conversation should NOT reopen modal
    const modalCountBeforeSameTap = modals.length;
    await Feeddo.handleNotificationTap({
      type: 'new_message',
      conversationId: 'conv-fg-1',
    });
    assert.equal(modals.length, modalCountBeforeSameTap);

    // Tapping another conversation switches directly to that chat
    await Feeddo.handleNotificationTap({
      type: 'new_message',
      conversationId: 'conv-other-2',
    });
    const lastModal = modals[modals.length - 1];
    assert.equal(lastModal.initialScreen, 'chat');
    assert.equal(lastModal.initialConversation?.id, 'conv-other-2');

    // createConversation delegates through API
    const created = await Feeddo.createConversation({ agentName: 'Helper' });
    assert.equal(created.id, 'conv-created-1');

    // dispose resets state
    Feeddo.dispose();
    assert.equal(FeeddoInternal.isInitialized, false);
    assert.equal(Feeddo.unreadMessageCount, 0);

    unsubBanner();
    unsubModal();
    unsubUnread();
  });

  it('truncates task description to 2 lines with ellipsis on TaskCard and triggers onTap', () => {
    const fullDescription =
      'First paragraph about the bug.\n\nSecond paragraph with full reproduction steps and extra details.';
    let tapped = false;

    const tree: any = (TaskCard as any)({
      task: {
        id: 'task-1',
        title: 'Dark mode contrast issue',
        description: fullDescription,
        status: 'todo',
        priority: 'medium',
        type: 'bug',
        upvoteCount: 5,
        commentCount: 2,
        myVote: null,
        comments: [],
        isOwner: true,
      },
      theme: FeeddoTheme.dark(),
      onTap: () => {
        tapped = true;
      },
    });

    const texts: any[] = [];
    const walk = (node: any) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach(walk);
        return;
      }
      if (node.type === 'Text') {
        texts.push(node);
      }
      if (node.props?.children) {
        walk(node.props.children);
      }
    };
    walk(tree);

    const descNode = texts.find(
      (node) =>
        typeof node.props?.children === 'string' &&
        node.props.children.includes('First paragraph')
    );
    assert.ok(descNode);
    assert.equal(descNode.props.numberOfLines, 2);
    assert.equal(descNode.props.ellipsizeMode, 'tail');
    assert.equal(
      descNode.props.children,
      'First paragraph about the bug. Second paragraph with full reproduction steps and extra details.'
    );

    tree.props.onPress();
    assert.equal(tapped, true);
  });
});
