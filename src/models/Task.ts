import { TaskComment, parseTaskComment } from './TaskComment';

export interface Task {
  id: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  type: 'feature' | 'bug' | string;
  upvoteCount: number;
  commentCount: number;
  myVote?: 'up' | 'down' | null;
  comments: TaskComment[];
  isOwner: boolean;
  conversationId?: string;
}

export function parseTask(json: any): Task {
  let commentsList: TaskComment[] = [];
  if (Array.isArray(json.comments)) {
    commentsList = json.comments.map(parseTaskComment);
  }

  return {
    id: json.id,
    title: json.title,
    description: json.description ?? '',
    status: json.status ?? 'todo',
    priority: json.priority ?? 'medium',
    type: json.type ?? 'feature',
    upvoteCount: Number(json.upvoteCount ?? json.upvote_count ?? 0),
    commentCount: Number(
      json.commentCount ?? json.comment_count ?? commentsList.length
    ),
    myVote: json.myVote ?? json.my_vote,
    comments: commentsList,
    isOwner: Boolean(json.isOwner ?? json.is_owner ?? false),
    conversationId: json.conversationId ?? json.conversation_id,
  };
}
