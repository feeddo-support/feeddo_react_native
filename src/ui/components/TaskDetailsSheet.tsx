import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Modal,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { Task } from '../../models/Task';
import { FeeddoTheme } from '../../theme/FeeddoTheme';
import { FeeddoIcon } from './FeeddoIcon';
import { ChatInputArea } from './ChatInputArea';
import { AttachmentPreview } from './AttachmentPreview';
import { FeeddoInternal } from '../../FeeddoClient';
import { MediaHelper } from '../../utils/MediaHelper';

interface TaskDetailsSheetProps {
  visible: boolean;
  taskId?: string;
  task?: Task;
  onClose: () => void;
  onOpenConversation?: (conversationId: string) => void;
  onTaskUpdated?: (updatedTask: Task) => void;
  theme: FeeddoTheme;
}

export const TaskDetailsSheet: React.FC<TaskDetailsSheetProps> = ({
  visible,
  taskId,
  task: initialTask,
  onClose,
  onOpenConversation,
  onTaskUpdated,
  theme,
}) => {
  const [task, setTask] = useState<Task | null>(initialTask ?? null);
  const [isLoading, setIsLoading] = useState<boolean>(!initialTask);
  const [error, setError] = useState<string | null>(null);
  const [commentText, setCommentText] = useState<string>('');
  const [attachments, setAttachments] = useState<Array<Record<string, any>>>([]);
  const [isSubmittingComment, setIsSubmittingComment] = useState<boolean>(false);
  const [isUploadingMedia, setIsUploadingMedia] = useState<boolean>(false);
  const [isVoting, setIsVoting] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<any>(null);

  useEffect(() => {
    if (!visible) {
      return;
    }

    setError(null);
    setAttachments([]);
    setCommentText('');

    if (initialTask) {
      setTask(initialTask);
      setIsLoading(false);
    } else {
      setTask(null);
      setIsLoading(true);
    }

    const targetId = taskId || initialTask?.id;
    if (targetId) {
      loadTask(targetId, !initialTask);
    }
  }, [visible, taskId, initialTask?.id]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 2500);
  };

  const loadTask = async (targetId?: string, showSpinnerIfEmpty: boolean = false) => {
    const id = targetId || taskId || initialTask?.id || task?.id;
    if (!id) return;

    try {
      if (showSpinnerIfEmpty) {
        setIsLoading(true);
      }
      setError(null);
      await FeeddoInternal.instance.ensureUserInitialized();
      const loaded = await FeeddoInternal.instance.apiService.getTask(
        id,
        FeeddoInternal.instance.userId ?? undefined
      );
      setTask(loaded);
      onTaskUpdated?.(loaded);
    } catch (e: any) {
      setError(e?.message || 'Failed to load task');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVote = async (voteType: 'up' | 'down') => {
    if (!task || isVoting) return;
    setIsVoting(true);

    const oldTask = task;
    const oldMyVote = oldTask.myVote;
    let newUpvoteCount = oldTask.upvoteCount;
    let newMyVote: 'up' | 'down' | null = voteType;

    if (oldMyVote === voteType) {
      newMyVote = null;
      if (oldMyVote === 'up') newUpvoteCount -= 1;
      else if (oldMyVote === 'down') newUpvoteCount += 1;
    } else {
      if (voteType === 'up') {
        newUpvoteCount += oldMyVote === 'down' ? 2 : 1;
      } else {
        newUpvoteCount -= oldMyVote === 'up' ? 2 : 1;
      }
    }

    const optimistic: Task = {
      ...oldTask,
      upvoteCount: newUpvoteCount,
      myVote: newMyVote,
    };

    setTask(optimistic);
    onTaskUpdated?.(optimistic);

    try {
      const res = await FeeddoInternal.instance.voteTask(task.id, newMyVote ?? 'none');
      if (res.upvoteCount !== undefined) {
        const finalTask: Task = {
          ...optimistic,
          upvoteCount: res.upvoteCount,
        };
        setTask(finalTask);
        onTaskUpdated?.(finalTask);
      }
    } catch (e: any) {
      setTask(oldTask);
      onTaskUpdated?.(oldTask);
      Alert.alert('Error', `Failed to vote: ${e?.message || e}`);
    } finally {
      setIsVoting(false);
    }
  };

  const handlePickAndUploadMedia = async () => {
    try {
      const file = await MediaHelper.pickImage();
      if (!file) return;

      const userId = await FeeddoInternal.instance.ensureUserInitialized();
      if (!userId) {
        Alert.alert('Error', 'User not identified');
        return;
      }

      setIsUploadingMedia(true);
      const media = await FeeddoInternal.instance.apiService.uploadMedia(file, userId);
      setAttachments((prev) => [...prev, media]);
    } catch (e: any) {
      Alert.alert('Error', `Failed to upload media: ${e?.message || e}`);
    } finally {
      setIsUploadingMedia(false);
    }
  };

  const handleSubmitComment = async () => {
    if (!task) return;
    if (commentText.trim().length === 0 && attachments.length === 0) return;

    setIsSubmittingComment(true);
    try {
      await FeeddoInternal.instance.addTaskComment(task.id, commentText.trim(), {
        attachments: attachments.length > 0 ? attachments : undefined,
      });
      setCommentText('');
      setAttachments([]);
      await loadTask(task.id, false);
      showToast('Comment added!');
    } catch (e: any) {
      Alert.alert('Error', `Failed to add comment: ${e?.message || e}`);
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const formatDate = (timestamp: number): string => {
    const d = new Date(timestamp);
    return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
  };

  const isBug = task?.type === 'bug';
  const apiKey = FeeddoInternal.isInitialized ? FeeddoInternal.instance.apiService.apiKey : undefined;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <TouchableOpacity activeOpacity={1} onPress={onClose} style={styles.backdropTouch} />

        <SafeAreaView
          style={[
            styles.sheetContainer,
            { backgroundColor: theme.colors.surface },
          ]}
        >
          {/* Drag Handle */}
          <View style={styles.handleContainer}>
            <View style={[styles.handleBar, { backgroundColor: theme.colors.divider }]} />
          </View>

          {toastMessage && (
            <View style={[styles.toastBanner, { backgroundColor: theme.colors.success }]}>
              <Text style={styles.toastText}>{toastMessage}</Text>
            </View>
          )}

          {isLoading ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
          ) : error && !task ? (
            <View style={styles.centerContainer}>
              <Text style={[styles.errorText, { color: theme.colors.error }]}>
                Failed to load task
              </Text>
              <TouchableOpacity
                onPress={() => loadTask(taskId || initialTask?.id, true)}
                style={styles.retryButton}
              >
                <Text style={[styles.retryText, { color: theme.colors.primary }]}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : !task ? (
            <View style={styles.centerContainer}>
              <Text style={{ color: theme.colors.textPrimary }}>Task not found</Text>
            </View>
          ) : (
            <>
              <ScrollView
                style={styles.scrollContent}
                contentContainerStyle={styles.scrollInner}
                keyboardShouldPersistTaps="handled"
              >
                {/* Type & Status Header */}
                <View style={styles.headerRow}>
                  <View style={styles.typeRow}>
                    <FeeddoIcon
                      name={isBug ? 'bug' : 'lightbulb'}
                      size={20}
                      color={isBug ? '#EF4444' : '#F59E0B'}
                    />
                    <Text
                      style={[
                        styles.typeText,
                        { color: theme.colors.textSecondary },
                      ]}
                    >
                      {task.type.toUpperCase()}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.statusPill,
                      { backgroundColor: theme.colors.background },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        { color: theme.colors.textPrimary },
                      ]}
                    >
                      {task.status.toUpperCase()}
                    </Text>
                  </View>
                </View>

                {/* Title */}
                <Text style={[styles.title, { color: theme.colors.textPrimary }]}>
                  {task.title}
                </Text>

                {/* Description */}
                {Boolean(task.description?.trim()) && (
                  <Text style={[styles.description, { color: theme.colors.textSecondary }]}>
                    {task.description}
                  </Text>
                )}

                {/* Vote Buttons */}
                <View style={styles.votesRow}>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => handleVote('up')}
                    style={[
                      styles.voteButton,
                      {
                        backgroundColor:
                          task.myVote === 'up'
                            ? 'rgba(59, 130, 246, 0.12)'
                            : theme.colors.background,
                        borderColor:
                          task.myVote === 'up'
                            ? 'rgba(59, 130, 246, 0.3)'
                            : 'transparent',
                      },
                    ]}
                  >
                    <FeeddoIcon
                      name="arrow_up"
                      size={16}
                      color={task.myVote === 'up' ? '#3B82F6' : theme.colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.voteButtonText,
                        {
                          color:
                            task.myVote === 'up'
                              ? '#3B82F6'
                              : theme.colors.textSecondary,
                        },
                      ]}
                    >
                      {task.upvoteCount}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => handleVote('down')}
                    style={[
                      styles.voteButton,
                      {
                        backgroundColor:
                          task.myVote === 'down'
                            ? 'rgba(239, 68, 68, 0.12)'
                            : theme.colors.background,
                        borderColor:
                          task.myVote === 'down'
                            ? 'rgba(239, 68, 68, 0.3)'
                            : 'transparent',
                      },
                    ]}
                  >
                    <FeeddoIcon
                      name="arrow_down"
                      size={16}
                      color={task.myVote === 'down' ? '#EF4444' : theme.colors.textSecondary}
                    />
                  </TouchableOpacity>
                </View>

                {/* View conversation button if owner */}
                {task.isOwner && Boolean(task.conversationId) && (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      onClose();
                      if (task.conversationId) {
                        onOpenConversation?.(task.conversationId);
                      }
                    }}
                    style={[
                      styles.viewConvButton,
                      { backgroundColor: theme.colors.primary },
                    ]}
                  >
                    <FeeddoIcon
                      name="chat"
                      size={18}
                      color={theme.isDark ? '#000000' : '#FFFFFF'}
                    />
                    <Text
                      style={[
                        styles.viewConvText,
                        { color: theme.isDark ? '#000000' : '#FFFFFF' },
                      ]}
                    >
                      View Conversation
                    </Text>
                  </TouchableOpacity>
                )}

                {/* Comments Header */}
                <Text style={[styles.commentsSectionTitle, { color: theme.colors.textPrimary }]}>
                  Comments
                </Text>

                {/* Comments List */}
                {task.comments.length === 0 ? (
                  <View style={styles.emptyComments}>
                    <Text style={{ color: theme.colors.textSecondary }}>
                      No comments yet
                    </Text>
                  </View>
                ) : (
                  task.comments.map((comment) => {
                    const isDev = comment.userType === 'developer';
                    return (
                      <View
                        key={comment.id}
                        style={[
                          styles.commentCard,
                          {
                            backgroundColor: theme.colors.background,
                            borderColor: theme.colors.border,
                          },
                        ]}
                      >
                        <View style={styles.commentHeader}>
                          <View
                            style={[
                              styles.commentAvatar,
                              {
                                backgroundColor: isDev
                                  ? 'rgba(168, 85, 247, 0.2)'
                                  : 'rgba(59, 130, 246, 0.2)',
                              },
                            ]}
                          >
                            <FeeddoIcon
                              name={isDev ? 'code' : 'person'}
                              size={14}
                              color={isDev ? '#A855F7' : '#3B82F6'}
                            />
                          </View>
                          <Text
                            style={[
                              styles.commentAuthor,
                              { color: theme.colors.textPrimary },
                            ]}
                          >
                            {comment.authorName || (isDev ? 'Developer' : 'User')}
                          </Text>
                          <Text
                            style={[
                              styles.commentDate,
                              { color: theme.colors.textSecondary },
                            ]}
                          >
                            {formatDate(comment.createdAt)}
                          </Text>
                        </View>
                        {Boolean(comment.content) && (
                          <Text
                            style={[
                              styles.commentContent,
                              { color: theme.colors.textPrimary },
                            ]}
                          >
                            {comment.content}
                          </Text>
                        )}
                        {Boolean(comment.attachments) &&
                          comment.attachments!.map((att, i) => (
                            <AttachmentPreview
                              key={i}
                              url={att.url}
                              contentType={att.contentType ?? att.mimeType}
                              fileName={att.fileName}
                              apiKey={apiKey}
                            />
                          ))}
                      </View>
                    );
                  })
                )}
              </ScrollView>

              {/* Staged attachment previews */}
              {attachments.length > 0 && (
                <View
                  style={[
                    styles.stagedAttachmentsRow,
                    {
                      backgroundColor: theme.colors.background,
                      borderTopColor: theme.colors.divider,
                    },
                  ]}
                >
                  {attachments.map((att, idx) => (
                    <View key={idx} style={styles.stagedItem}>
                      <View
                        style={[
                          styles.stagedThumbBox,
                          { borderColor: theme.colors.border },
                        ]}
                      >
                        <AttachmentPreview
                          url={att.url}
                          contentType={att.contentType ?? att.mimeType}
                          fileName={att.fileName}
                          apiKey={apiKey}
                        />
                      </View>
                      <TouchableOpacity
                        style={[styles.removeAttachmentBtn, { backgroundColor: theme.colors.error }]}
                        onPress={() =>
                          setAttachments((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <FeeddoIcon name="close" size={10} color="#FFFFFF" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              {/* Add Comment Input */}
              <ChatInputArea
                value={commentText}
                onChangeText={setCommentText}
                onSend={handleSubmitComment}
                onAttachment={handlePickAndUploadMedia}
                allowEmptySend={attachments.length > 0}
                isSending={isSubmittingComment || isUploadingMedia}
                hintText="Add a comment..."
                theme={theme}
              />
            </>
          )}
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  backdropTouch: {
    flex: 1,
  },
  sheetContainer: {
    height: '85%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  toastBanner: {
    marginHorizontal: 20,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  errorText: {
    fontSize: 15,
    fontWeight: '600',
  },
  retryButton: {
    marginTop: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  retryText: {
    fontSize: 15,
    fontWeight: '600',
  },
  scrollContent: {
    flex: 1,
  },
  scrollInner: {
    padding: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  typeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  typeText: {
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 8,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '500',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: 16,
    lineHeight: 26,
  },
  description: {
    fontSize: 16,
    marginTop: 12,
    lineHeight: 24,
  },
  votesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 24,
  },
  voteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 12,
  },
  voteButtonText: {
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 4,
  },
  viewConvButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 16,
  },
  viewConvText: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  commentsSectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 32,
    marginBottom: 16,
  },
  emptyComments: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  commentCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  commentAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentAuthor: {
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 8,
    flex: 1,
  },
  commentDate: {
    fontSize: 12,
  },
  commentContent: {
    fontSize: 14,
    marginTop: 8,
    lineHeight: 20,
  },
  stagedAttachmentsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderTopWidth: 1,
    gap: 8,
  },
  stagedItem: {
    position: 'relative',
  },
  stagedThumbBox: {
    width: 60,
    height: 60,
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
  },
  removeAttachmentBtn: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
