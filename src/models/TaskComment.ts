export interface TaskComment {
  id: string;
  content: string;
  userType: 'end_user' | 'developer' | string;
  authorName?: string;
  createdAt: number;
  hasAttachments: boolean;
  attachments?: Array<Record<string, any>>;
}

export function parseTaskComment(json: any): TaskComment {
  let attachmentsList: Array<Record<string, any>> | undefined;
  if (Array.isArray(json.attachments)) {
    attachmentsList = json.attachments;
  } else if (typeof json.attachments === 'string') {
    try {
      const parsed = JSON.parse(json.attachments);
      if (Array.isArray(parsed)) {
        attachmentsList = parsed;
      }
    } catch (_) {}
  }

  return {
    id: json.id,
    content: json.content ?? '',
    userType: json.userType ?? json.user_type ?? 'end_user',
    authorName: json.authorName ?? json.author_name,
    createdAt: Number(json.createdAt ?? json.created_at ?? 0),
    hasAttachments:
      json.hasAttachments === true ||
      json.has_attachments === 1 ||
      json.has_attachments === true,
    attachments: attachmentsList,
  };
}
