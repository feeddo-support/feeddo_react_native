const TASK_TYPES = new Set([
  'task_released',
  'task_status_changed',
  'task_comment',
  'task_created',
]);

const CONVERSATION_TYPES = new Set(['chat_message', 'new_message', 'conversation_resolved']);

const KNOWN_TYPES = new Set([...TASK_TYPES, ...CONVERSATION_TYPES]);

export function stringValue(value: any): string | undefined {
  if (typeof value === 'string') {
    return value.length > 0 ? value : undefined;
  }
  return undefined;
}

export function intValue(value: any): number | undefined {
  if (typeof value === 'number' && !isNaN(value)) return Math.floor(value);
  if (typeof value === 'string') {
    const parsed = parseInt(value, 10);
    return isNaN(parsed) ? undefined : parsed;
  }
  return undefined;
}

/**
 * Normalizes APNs, FCM, Expo, and WebSocket notification payloads into a flat dictionary
 * matching the Flutter, iOS, and Android Feeddo SDK contracts.
 */
export function normalizeNotificationPayload(raw: any): Record<string, any> {
  if (!raw || typeof raw !== 'object') return {};

  const normalized: Record<string, any> = {};

  // Handle README / wrapper shape `{ payload, data, title, message }`
  const sourceObj =
    raw.payload && typeof raw.payload === 'object' && !raw.type && !raw.conversationId && !raw.taskId
      ? raw.payload
      : raw;

  // 1. Nested `data` object or JSON string
  const nestedData = sourceObj.data;
  if (nestedData && typeof nestedData === 'object') {
    for (const [k, v] of Object.entries(nestedData)) {
      if (v !== null && v !== undefined) {
        normalized[k] = v;
      }
    }
  } else if (typeof nestedData === 'string') {
    try {
      const parsed = JSON.parse(nestedData);
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (v !== null && v !== undefined) {
            normalized[k] = v;
          }
        }
      }
    } catch (_) {}
  }

  // 2. Top-level keys excluding `aps`, `data`, `notification`
  for (const [k, v] of Object.entries(sourceObj)) {
    if (k === 'aps' || k === 'data' || k === 'notification') continue;
    if (normalized[k] === undefined && v !== null && v !== undefined) {
      normalized[k] = v;
    }
  }

  // 3. Extract `aps.alert` and `aps.badge` if present (APNs)
  const aps = sourceObj.aps;
  if (aps && typeof aps === 'object') {
    if (aps.alert && typeof aps.alert === 'object') {
      if (typeof aps.alert.title === 'string' && aps.alert.title && !normalized.title) {
        normalized.title = aps.alert.title;
      }
      if (typeof aps.alert.body === 'string' && aps.alert.body && !normalized.body) {
        normalized.body = aps.alert.body;
      }
    } else if (typeof aps.alert === 'string' && aps.alert && !normalized.body) {
      normalized.body = aps.alert;
    }
    if (aps.badge !== undefined && aps.badge !== null && normalized.badge === undefined) {
      normalized.badge = aps.badge;
    }
  }

  // 4. Extract FCM `notification.title` / `notification.body` if present
  const notif = raw.notification;
  if (notif && typeof notif === 'object') {
    if (typeof notif.title === 'string' && notif.title && !normalized.title) {
      normalized.title = notif.title;
    }
    if (typeof notif.body === 'string' && notif.body && !normalized.body) {
      normalized.body = notif.body;
    }
  }

  // Propagate wrapper title/message if present on `raw`
  if (typeof raw.title === 'string' && raw.title && !normalized.title) {
    normalized.title = raw.title;
  }
  if (typeof raw.message === 'string' && raw.message && !normalized.body) {
    normalized.body = raw.message;
  }

  // Normalize snake_case identifiers to camelCase aliases matching Flutter/iOS/Android payloads
  const aliasPairs: Array<[string, string]> = [
    ['conversation_id', 'conversationId'],
    ['task_id', 'taskId'],
    ['comment_id', 'commentId'],
    ['message_id', 'messageId'],
    ['ticket_id', 'ticketId'],
    ['user_id', 'userId'],
  ];
  for (const [snake, camel] of aliasPairs) {
    if (normalized[camel] === undefined && normalized[snake] !== undefined) {
      normalized[camel] = normalized[snake];
    }
  }

  return normalized;
}

export function isTaskNotification(type: string | undefined, payload: Record<string, any>): boolean {
  if (type && TASK_TYPES.has(type)) return true;
  return !type && Boolean(stringValue(payload.taskId));
}

export function isConversationNotification(
  type: string | undefined,
  payload: Record<string, any>
): boolean {
  if (type && CONVERSATION_TYPES.has(type)) return true;
  return !type && Boolean(stringValue(payload.conversationId));
}

export function isFeeddoNotification(payload: Record<string, any> | null | undefined): boolean {
  if (!payload || typeof payload !== 'object') return false;
  const type = stringValue(payload.type);
  if (type && KNOWN_TYPES.has(type)) return true;
  if (stringValue(payload.source) === 'feeddo') return true;
  return Boolean(stringValue(payload.conversationId) || stringValue(payload.taskId));
}

export function buildChatDedupKey(conversationId: string, contentOrBody?: string): string {
  const raw = (contentOrBody ?? '').trim();
  let stripped = raw;
  const lower = raw.toLowerCase();
  if (lower.startsWith('new message from ')) {
    const idx = raw.indexOf(': ');
    if (idx !== -1 && idx + 2 <= raw.length) {
      stripped = raw.slice(idx + 2);
    }
  }
  let normalized = stripped;
  if (normalized.endsWith('...')) {
    normalized = normalized.slice(0, -3);
  }
  normalized = normalized.trim().toLowerCase().slice(0, 40);
  return `chat:${conversationId}:${normalized}`;
}

export function buildNotificationDedupKey(
  payload: Record<string, any>,
  body?: string
): string | null {
  const type = stringValue(payload.type);
  const conversationId = stringValue(payload.conversationId);
  const taskId = stringValue(payload.taskId);

  if ((type === 'chat_message' || type === 'new_message') && conversationId) {
    return buildChatDedupKey(conversationId, body ?? stringValue(payload.body));
  }
  if (type === 'conversation_resolved' && conversationId) {
    return `conversation_resolved:${conversationId}`;
  }
  if (type && TASK_TYPES.has(type) && taskId) {
    const suffix = stringValue(payload.commentId) ?? stringValue(payload.status) ?? '';
    return `${type}:${taskId}:${suffix}`;
  }
  if (conversationId) {
    return `conv:${conversationId}`;
  }
  if (taskId) {
    return `task:${taskId}`;
  }
  return null;
}

export class NotificationDeduplicator {
  private readonly windowMs: number;
  private readonly nowMs: () => number;
  private seen = new Map<string, number>();

  constructor(windowMs: number = 15000, nowMs: () => number = () => Date.now()) {
    this.windowMs = windowMs;
    this.nowMs = nowMs;
  }

  public markIfNew(key: string): boolean {
    const now = this.nowMs();
    this.pruneExpired(now);

    if (this.seen.has(key)) {
      return false;
    }
    this.seen.set(key, now);
    return true;
  }

  public clear(): void {
    this.seen.clear();
  }

  private pruneExpired(now: number): void {
    for (const [key, ts] of this.seen.entries()) {
      if (now - ts > this.windowMs) {
        this.seen.delete(key);
      }
    }
    while (this.seen.size > 100) {
      const oldestKey = this.seen.keys().next().value;
      if (oldestKey !== undefined) {
        this.seen.delete(oldestKey);
      } else {
        break;
      }
    }
  }
}
