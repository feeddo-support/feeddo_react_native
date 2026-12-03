export interface FeeddoNotification {
  id: string;
  appId: string;
  endUserId: string;
  title?: string;
  body?: string;
  data?: Record<string, any>;
  isRead: boolean;
  createdAt: number;
}

export interface GetNotificationsResponse {
  notifications: FeeddoNotification[];
}

export function parseFeeddoNotification(json: any): FeeddoNotification {
  return {
    id: json.id,
    appId: json.appId ?? json.app_id,
    endUserId: json.endUserId ?? json.end_user_id,
    title: json.title,
    body: json.body,
    data: typeof json.data === 'object' && json.data !== null ? json.data : undefined,
    isRead: json.is_read === true || json.is_read === 1 || json.isRead === true,
    createdAt: typeof json.created_at === 'number'
      ? json.created_at
      : Number(json.created_at ?? json.createdAt ?? Date.now()),
  };
}
