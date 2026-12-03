import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { Conversation } from '../../models/Conversation';
import { Message } from '../../models/Message';
import { Task } from '../../models/Task';
import { Ticket } from '../../models/Ticket';
import { FeeddoTheme } from '../../theme/FeeddoTheme';
import { FeeddoIcon } from '../components/FeeddoIcon';
import { MessageBubble } from '../components/MessageBubble';
import { ChatInputArea } from '../components/ChatInputArea';
import { TaskCard } from '../components/TaskCard';
import { TicketCard } from '../components/TicketCard';
import { TaskDetailsSheet } from '../components/TaskDetailsSheet';
import { TicketDetailsSheet } from '../components/TicketDetailsSheet';
import { TypingIndicator } from '../components/TypingIndicator';
import { RatingWidget } from '../components/RatingWidget';
import { StorageHelper } from '../../utils/StorageHelper';
import { MediaHelper } from '../../utils/MediaHelper';
import { FeeddoInternal } from '../../FeeddoClient';

interface FeeddoChatScreenProps {
  conversation?: Conversation | null;
  theme?: FeeddoTheme;
  initialMessage?: string;
  onBack: () => void;
  onOpenConversation?: (conversation: Conversation) => void;
}

export const FeeddoChatScreen: React.FC<FeeddoChatScreenProps> = ({
  conversation: initialConv,
  theme: customTheme,
  initialMessage,
  onBack,
  onOpenConversation,
}) => {
  const theme = customTheme ?? FeeddoTheme.light();
  const [conversation, setConversation] = useState<Conversation | null>(initialConv ?? null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(Boolean(initialConv));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isInitializingConversation, setIsInitializingConversation] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [systemStatus, setSystemStatus] = useState<string | null>(null);

  const [taskCache, setTaskCache] = useState<Record<string, Task>>({});
  const [ticketCache, setTicketCache] = useState<Record<string, Ticket>>({});
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [, setConvUpdateTick] = useState(0);

  const flatListRef = useRef<FlatList>(null);
  const currentConvIdRef = useRef<string | null>(initialConv?.id ?? null);
  const activeConversationRef = useRef<Conversation | null>(initialConv ?? null);
  const taskFetchingRef = useRef<Set<string>>(new Set());
  const ticketFetchingRef = useRef<Set<string>>(new Set());
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const targetConv = initialConv ?? null;
    setConversation(targetConv);
    activeConversationRef.current = targetConv;
    currentConvIdRef.current = targetConv?.id ?? null;
    setMessages([]);
    setLoadError(null);
    setIsTyping(false);
    setSystemStatus(null);
    setIsInitializingConversation(false);
    taskFetchingRef.current.clear();
    ticketFetchingRef.current.clear();

    if (targetConv) {
      FeeddoInternal.instance.conversationService.setActiveConversationId(targetConv.id);
      loadMessages(targetConv);
      const timer = setTimeout(() => {
        FeeddoInternal.instance.conversationService.sendReadReceipt(targetConv.id);
      }, 500);
      FeeddoInternal.instance.connectWebSocket(targetConv.id).catch(() => {});

      const unsubscribeWs = FeeddoInternal.instance.webSocketService.subscribe(handleWsMessage);
      const unsubscribeConv = FeeddoInternal.instance.conversationService.addListener(() => {
        setConvUpdateTick((t) => t + 1);
        const current = activeConversationRef.current;
        if (current) {
          const latest = FeeddoInternal.instance.conversationService.conversations.find(
            (c) => c.id === current.id
          );
          if (latest && latest.status === 'resolved') {
            StorageHelper.setHasActiveConversation(false).catch(() => {});
          }
        }
      });

      return () => {
        clearTimeout(timer);
        if (activeConversationRef.current) {
          FeeddoInternal.instance.conversationService.updateConversation(
            activeConversationRef.current
          );
        }
        FeeddoInternal.instance.conversationService.setActiveConversationId(null);
        unsubscribeWs();
        unsubscribeConv();
      };
    } else {
      setIsLoading(false);
      addWelcomeMessage(null);
      FeeddoInternal.instance.connectWebSocket(undefined).catch(() => {});

      const unsubscribeWs = FeeddoInternal.instance.webSocketService.subscribe(handleWsMessage);
      const unsubscribeConv = FeeddoInternal.instance.conversationService.addListener(() => {
        setConvUpdateTick((t) => t + 1);
      });

      return () => {
        if (activeConversationRef.current) {
          FeeddoInternal.instance.conversationService.updateConversation(
            activeConversationRef.current
          );
        }
        FeeddoInternal.instance.conversationService.setActiveConversationId(null);
        unsubscribeWs();
        unsubscribeConv();
      };
    }
  }, [initialConv?.id, initialMessage]);

  const parseMessageCards = (
    content: string
  ): { cleanText: string; taskId?: string; ticketId?: string } => {
    const regex = /```json\s*(\{[\s\S]*?\})\s*```/;
    const match = regex.exec(content);

    if (match) {
      try {
        const parsed = JSON.parse(match[1]);
        const taskId = parsed.taskId as string | undefined;
        const ticketId = parsed.ticketId as string | undefined;
        if (taskId || ticketId) {
          const cleanText = content.replace(match[0], '').trim();
          return { cleanText, taskId, ticketId };
        }
      } catch (_) {}
    }
    return { cleanText: content };
  };

  const addWelcomeMessage = (conv: Conversation | null) => {
    const convId = conv?.id || 'new';
    const welcomeContent =
      initialMessage ||
      'How can I help you?\nYou can ask any question about the app, report a bug, or request a new feature.';

    const welcomeMsg: Message = {
      id: `welcome-${convId}`,
      conversationId: convId,
      role: 'assistant',
      content: welcomeContent,
      hasAttachments: false,
      createdAt: conv?.startedAt || Date.now(),
      displayName: FeeddoInternal.instance.chatBotName,
    };

    setMessages((prev) => (prev.length === 0 ? [welcomeMsg] : [...prev, welcomeMsg]));
  };

  const loadMessages = async (targetConv: Conversation) => {
    setIsLoading(true);
    setLoadError(null);

    try {
      const list = await FeeddoInternal.instance.apiService.getMessages(targetConv.id);
      if (!isMountedRef.current) return;

      const reversed = [...list].reverse();
      const welcomeContent =
        initialMessage ||
        'How can I help you?\nYou can ask any question about the app, report a bug, or request a new feature.';
      const welcomeMsg: Message = {
        id: `welcome-${targetConv.id}`,
        conversationId: targetConv.id,
        role: 'assistant',
        content: welcomeContent,
        hasAttachments: false,
        createdAt: targetConv.startedAt || Date.now(),
        displayName: FeeddoInternal.instance.chatBotName,
      };

      setMessages([...reversed, welcomeMsg]);
      FeeddoInternal.instance.conversationService.sendReadReceipt(targetConv.id);
    } catch (e: any) {
      if (isMountedRef.current) {
        setLoadError(e?.message || 'Failed to load messages');
      }
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  };

  const handleWsMessage = (data: Record<string, any>) => {
    if (data.type === 'system') return;

    if (data.type === 'error' || data.success === false) {
      setIsTyping(false);
      setIsInitializingConversation(false);
      setSystemStatus(null);
      Alert.alert('Error', data.error || data.message || 'Unknown error');
      return;
    }

    if (!currentConvIdRef.current && data.conversationId) {
      currentConvIdRef.current = data.conversationId;
      fetchNewConversation(data.conversationId);
    }

    if (
      currentConvIdRef.current &&
      data.conversationId &&
      data.conversationId !== currentConvIdRef.current
    ) {
      return;
    }

    if (data.role === 'assistant' || data.role === 'human') {
      const msg: Message = {
        id: data.id || `msg_${Date.now()}`,
        conversationId:
          data.conversationId || currentConvIdRef.current || conversation?.id || 'current',
        role: data.role,
        content: data.content,
        hasAttachments: Boolean(data.hasAttachments || data.attachments),
        attachments: data.attachments,
        createdAt: data.createdAt || Date.now(),
        displayName: data.displayName,
      };

      if (msg.content) {
        const parsed = parseMessageCards(msg.content);
        if (parsed.taskId) {
          taskFetchingRef.current.delete(parsed.taskId);
          setTaskCache((prev) => {
            const next = { ...prev };
            delete next[parsed.taskId!];
            return next;
          });
        }
        if (parsed.ticketId) {
          ticketFetchingRef.current.delete(parsed.ticketId);
          setTicketCache((prev) => {
            const next = { ...prev };
            delete next[parsed.ticketId!];
            return next;
          });
        }
      }

      setMessages((prev) => [msg, ...prev]);
      setIsTyping(false);
      setSystemStatus(null);

      const currentConv = activeConversationRef.current;
      if (currentConv) {
        const parsed = parseMessageCards(msg.content || '');
        const updatedConv: Conversation = {
          ...currentConv,
          lastMessagePreview: parsed.cleanText || msg.content,
          lastMessageAt: msg.createdAt,
          displayName: msg.displayName || currentConv.displayName,
        };
        activeConversationRef.current = updatedConv;
        setConversation(updatedConv);
        FeeddoInternal.instance.conversationService.updateConversation(updatedConv);
      }

      const convId = currentConvIdRef.current || currentConv?.id;
      if (convId) {
        FeeddoInternal.instance.conversationService.sendReadReceipt(convId);
      }
    } else if (data.type === 'typing') {
      setIsTyping(data.status === 'on');
    } else if (data.type === 'system_status') {
      setSystemStatus(data.content || null);
    }
  };

  const fetchNewConversation = async (convId: string) => {
    try {
      currentConvIdRef.current = convId;
      const cached = FeeddoInternal.instance.conversationService.conversations.find(
        (c) => c.id === convId
      );
      const loaded = cached ?? (await FeeddoInternal.instance.apiService.getConversation(convId));
      if (!isMountedRef.current) return;

      activeConversationRef.current = loaded;
      setConversation(loaded);
      setIsInitializingConversation(false);
      FeeddoInternal.instance.conversationService.updateConversation(loaded);
      FeeddoInternal.instance.conversationService.setActiveConversationId(convId);
    } catch (_) {
      if (isMountedRef.current) {
        setIsInitializingConversation(false);
      }
    }
  };

  const renderTaskCard = (taskId: string) => {
    const cached = taskCache[taskId];
    if (cached) {
      return (
        <TaskCard
          task={cached}
          theme={theme}
          onTap={() => setSelectedTask(cached)}
        />
      );
    }

    if (!taskFetchingRef.current.has(taskId)) {
      taskFetchingRef.current.add(taskId);
      FeeddoInternal.instance.apiService
        .getTask(taskId, FeeddoInternal.instance.userId ?? undefined)
        .then((t) => {
          if (isMountedRef.current) {
            setTaskCache((prev) => ({ ...prev, [taskId]: t }));
          }
        })
        .catch(() => {
          taskFetchingRef.current.delete(taskId);
        });
    }

    return (
      <View style={{ padding: 8 }}>
        <ActivityIndicator size="small" color={theme.colors.primary} />
      </View>
    );
  };

  const renderTicketCard = (ticketId: string) => {
    const cached = ticketCache[ticketId];
    if (cached) {
      return (
        <TicketCard
          ticket={cached}
          theme={theme}
          onTap={() => setSelectedTicket(cached)}
        />
      );
    }

    if (!ticketFetchingRef.current.has(ticketId)) {
      ticketFetchingRef.current.add(ticketId);
      FeeddoInternal.instance
        .getTicket(ticketId)
        .then((tk) => {
          if (isMountedRef.current) {
            setTicketCache((prev) => ({ ...prev, [ticketId]: tk }));
          }
        })
        .catch(() => {
          ticketFetchingRef.current.delete(ticketId);
        });
    }

    return (
      <View style={{ padding: 8 }}>
        <ActivityIndicator size="small" color={theme.colors.primary} />
      </View>
    );
  };

  const handlePickAndUploadMedia = async () => {
    try {
      const file = await MediaHelper.pickImage();
      if (!file) return;

      const userId = await FeeddoInternal.instance.ensureUserInitialized();
      if (!userId) {
        Alert.alert('Error', 'User not logged in');
        return;
      }

      setIsSending(true);
      const media = await FeeddoInternal.instance.apiService.uploadMedia(file, userId);
      await sendAttachmentMessage(media);
    } catch (e: any) {
      Alert.alert('Upload Failed', e?.message || 'Failed to upload media');
    } finally {
      if (isMountedRef.current) {
        setIsSending(false);
      }
    }
  };

  const sendAttachmentMessage = async (media: Record<string, any>) => {
    const tempMsg: Message = {
      id: `temp_${Date.now()}`,
      conversationId: conversation?.id || currentConvIdRef.current || 'temp',
      role: 'user',
      content: 'Sent an attachment',
      hasAttachments: true,
      attachments: [media],
      createdAt: Date.now(),
    };

    setMessages((prev) => [tempMsg, ...prev]);

    const payload: Record<string, any> = {
      type: 'message',
      message: 'Sent an attachment',
      id: tempMsg.id,
      attachments: [media],
    };

    const convId = conversation?.id || currentConvIdRef.current;
    if (convId) {
      payload.conversationId = convId;
      if (conversation) {
        const updatedConv: Conversation = {
          ...conversation,
          lastMessagePreview: 'Sent an attachment',
          lastMessageAt: tempMsg.createdAt,
        };
        activeConversationRef.current = updatedConv;
        setConversation(updatedConv);
        FeeddoInternal.instance.conversationService.updateConversation(updatedConv);
      }
    } else {
      setIsInitializingConversation(true);
    }

    await FeeddoInternal.instance.webSocketService.send(payload);
    await StorageHelper.setHasActiveConversation(true);
  };

  const handleSendMessageWithText = async (customText?: string) => {
    const text = (customText ?? inputText).trim();
    if (text.length === 0) return;

    if (!customText) {
      setInputText('');
    }
    setIsSending(true);
    if (!conversation && !currentConvIdRef.current) {
      setIsInitializingConversation(true);
    }

    const tempMsg: Message = {
      id: `temp_${Date.now()}`,
      conversationId: conversation?.id || currentConvIdRef.current || 'temp',
      role: 'user',
      content: text,
      createdAt: Date.now(),
      hasAttachments: false,
    };

    setMessages((prev) => [tempMsg, ...prev]);

    const payload: Record<string, any> = {
      type: 'message',
      message: text,
      id: tempMsg.id,
    };

    const convId = conversation?.id || currentConvIdRef.current;
    if (convId) {
      payload.conversationId = convId;
      if (conversation) {
        const updatedConv: Conversation = {
          ...conversation,
          lastMessagePreview: text,
          lastMessageAt: tempMsg.createdAt,
        };
        activeConversationRef.current = updatedConv;
        setConversation(updatedConv);
        FeeddoInternal.instance.conversationService.updateConversation(updatedConv);
      }
    }

    try {
      await FeeddoInternal.instance.webSocketService.send(payload);
      await StorageHelper.setHasActiveConversation(true);
    } catch (err) {
      console.warn('Feeddo Chat: send message error:', err);
    } finally {
      if (isMountedRef.current) {
        setIsSending(false);
      }
    }
  };

  const handleSendMessage = () => {
    handleSendMessageWithText();
  };

  const handleRateConversation = async (rating: number) => {
    if (!effectiveConversation) return;
    try {
      await FeeddoInternal.instance.conversationService.rateConversation(
        effectiveConversation.id,
        rating
      );
      const updated: Conversation = {
        ...effectiveConversation,
        userSatisfaction: rating,
      };
      activeConversationRef.current = updated;
      setConversation(updated);
      Alert.alert('Thank you', 'Thank you for your feedback!');
    } catch (e: any) {
      Alert.alert('Error', `Failed to submit rating: ${e?.message || e}`);
    }
  };

  const handleOpenLinkedConversation = async (targetConvId: string) => {
    if (targetConvId === effectiveConversation?.id) {
      return;
    }
    try {
      const cached = FeeddoInternal.instance.conversationService.conversations.find(
        (c) => c.id === targetConvId
      );
      const loaded =
        cached ?? (await FeeddoInternal.instance.apiService.getConversation(targetConvId));
      onOpenConversation?.(loaded);
    } catch (e: any) {
      Alert.alert('Error', `Failed to open conversation: ${e?.message || e}`);
    }
  };

  // Always pick up latest conversation from ConversationService (matching Flutter)
  const effectiveConversation = conversation
    ? FeeddoInternal.instance.conversationService.conversations.find(
        (c) => c.id === conversation.id
      ) ?? conversation
    : null;

  const displayTitle =
    effectiveConversation?.displayName ||
    effectiveConversation?.title ||
    FeeddoInternal.instance.chatBotName;

  const onPrimaryColor = theme.isDark ? '#000000' : '#FFFFFF';
  const isResolved = effectiveConversation?.status === 'resolved';
  const isOnline = effectiveConversation?.status === 'active';
  const hasRating =
    effectiveConversation?.userSatisfaction !== undefined &&
    effectiveConversation.userSatisfaction > 0;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* AppBar */}
      <View
        style={[
          styles.appBar,
          {
            backgroundColor: theme.colors.appBarBackground,
            borderBottomColor: `${theme.colors.divider}1A`,
          },
        ]}
      >
        <TouchableOpacity activeOpacity={0.8} onPress={onBack} style={styles.backButton}>
          <FeeddoIcon name="arrow_back" size={20} color={theme.colors.iconColor} />
        </TouchableOpacity>

        {/* Bot Initial Circle */}
        <View style={[styles.avatarCircle, { backgroundColor: theme.colors.primary }]}>
          <Text style={[styles.avatarLetter, { color: onPrimaryColor }]}>
            {displayTitle.trim().length > 0 ? displayTitle.trim()[0].toUpperCase() : 'F'}
          </Text>
        </View>

        <View style={styles.titleContainer}>
          <Text
            style={[styles.appBarTitle, { color: theme.colors.textPrimary }]}
            numberOfLines={1}
          >
            {displayTitle}
          </Text>
          {isOnline && (
            <View style={styles.onlineStatusRow}>
              <View style={[styles.onlineDot, { backgroundColor: theme.colors.success }]} />
              <Text style={[styles.onlineText, { color: theme.colors.textSecondary }]}>
                Online
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* Messages List */}
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {isLoading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
          </View>
        ) : loadError ? (
          <View style={styles.centerContainer}>
            <Text style={[styles.errorText, { color: theme.colors.error }]}>
              Failed to load messages
            </Text>
            <TouchableOpacity
              onPress={() => effectiveConversation && loadMessages(effectiveConversation)}
              style={styles.retryButton}
            >
              <Text style={[styles.retryText, { color: theme.colors.primary }]}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            inverted
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listPadding}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const cards = item.content ? parseMessageCards(item.content) : { cleanText: '' };
              return (
                <MessageBubble
                  message={item}
                  theme={theme}
                  taskCard={cards.taskId ? renderTaskCard(cards.taskId) : undefined}
                  ticketCard={cards.ticketId ? renderTicketCard(cards.ticketId) : undefined}
                  apiKey={FeeddoInternal.instance.apiService.apiKey}
                />
              );
            }}
            ListHeaderComponent={
              isTyping || systemStatus ? (
                <View style={styles.statusRow}>
                  {systemStatus ? (
                    <View style={styles.statusIndicator}>
                      <ActivityIndicator
                        size="small"
                        color={theme.colors.textSecondary}
                        style={{ marginRight: 8 }}
                      />
                      <Text
                        style={[
                          styles.statusText,
                          { color: theme.colors.textSecondary },
                        ]}
                      >
                        {systemStatus}
                      </Text>
                    </View>
                  ) : isTyping ? (
                    <View
                      style={[
                        styles.typingBox,
                        {
                          backgroundColor: theme.colors.surface,
                          borderColor: theme.colors.border,
                        },
                      ]}
                    >
                      <TypingIndicator theme={theme} color={theme.colors.textSecondary} />
                    </View>
                  ) : null}
                </View>
              ) : undefined
            }
          />
        )}

        {/* Bottom Input or Resolved Rating */}
        {isResolved ? (
          <View
            style={[
              styles.resolvedContainer,
              {
                backgroundColor: theme.colors.surface,
                borderTopColor: theme.colors.border,
              },
            ]}
          >
            <Text style={[styles.resolvedText, { color: theme.colors.textSecondary }]}>
              This conversation has been resolved.
            </Text>
            <Text style={[styles.ratingPrompt, { color: theme.colors.textPrimary }]}>
              {hasRating ? 'Your rating:' : 'How would you rate your experience?'}
            </Text>
            <View style={{ marginTop: 6 }}>
              <RatingWidget
                initialRating={effectiveConversation?.userSatisfaction ?? 0}
                onRatingChanged={handleRateConversation}
                readOnly={hasRating}
                theme={theme}
              />
            </View>
            {hasRating && (
              <Text style={[styles.thankYouText, { color: theme.colors.success }]}>
                Thank you for your feedback!
              </Text>
            )}
          </View>
        ) : (
          <ChatInputArea
            value={inputText}
            onChangeText={setInputText}
            onSend={handleSendMessage}
            onAttachment={handlePickAndUploadMedia}
            isSending={isSending || isInitializingConversation}
            autoFocus
            theme={theme}
          />
        )}
      </KeyboardAvoidingView>

      {/* Task / Ticket Sheets */}
      <TaskDetailsSheet
        visible={Boolean(selectedTask)}
        task={selectedTask ?? undefined}
        onClose={() => setSelectedTask(null)}
        onOpenConversation={(convId) => {
          setSelectedTask(null);
          handleOpenLinkedConversation(convId);
        }}
        onTaskUpdated={(updated) => {
          setTaskCache((prev) => ({ ...prev, [updated.id]: updated }));
        }}
        theme={theme}
      />

      <TicketDetailsSheet
        visible={Boolean(selectedTicket)}
        ticket={selectedTicket ?? undefined}
        onClose={() => setSelectedTicket(null)}
        onOpenConversation={(convId) => {
          setSelectedTicket(null);
          handleOpenLinkedConversation(convId);
        }}
        theme={theme}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardContainer: {
    flex: 1,
  },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 6,
    marginRight: 8,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    fontSize: 16,
    fontWeight: '700',
  },
  titleContainer: {
    marginLeft: 12,
    flex: 1,
  },
  appBarTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  onlineStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },
  onlineText: {
    fontSize: 12,
    fontWeight: '500',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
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
  listPadding: {
    paddingVertical: 16,
  },
  statusRow: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
  },
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusText: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  typingBox: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
  },
  resolvedContainer: {
    padding: 16,
    alignItems: 'center',
    borderTopWidth: 1,
  },
  resolvedText: {
    fontSize: 14,
    fontWeight: '500',
  },
  ratingPrompt: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: 8,
  },
  thankYouText: {
    fontSize: 12,
    fontStyle: 'italic',
    marginTop: 8,
  },
});
