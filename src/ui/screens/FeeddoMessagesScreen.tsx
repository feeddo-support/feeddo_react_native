import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { Conversation } from '../../models/Conversation';
import { FeeddoTheme } from '../../theme/FeeddoTheme';
import { FeeddoIcon } from '../components/FeeddoIcon';
import { FeeddoInternal } from '../../FeeddoClient';

interface FeeddoMessagesScreenProps {
  theme: FeeddoTheme;
  isActive?: boolean;
  onBack: () => void;
  onOpenConversation: (conversation: Conversation | null) => void;
}

export const FeeddoMessagesScreen: React.FC<FeeddoMessagesScreenProps> = ({
  theme,
  isActive = true,
  onBack,
  onOpenConversation,
}) => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const wasActive = useRef(isActive);

  useEffect(() => {
    loadConversations();

    const unsubscribe = FeeddoInternal.instance.conversationService.addListener(() => {
      const svc = FeeddoInternal.instance.conversationService;
      setConversations(svc.conversations);
      setIsLoading(svc.isLoading);
      setError(svc.error);
    });

    FeeddoInternal.instance.connectWebSocket().catch(() => { });

    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (isActive && !wasActive.current) {
      FeeddoInternal.instance.connectWebSocket().catch(() => { });
      loadConversations();
    }
    wasActive.current = isActive;
  }, [isActive]);

  const loadConversations = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const list = await FeeddoInternal.getConversations();
      const svcError = FeeddoInternal.instance.conversationService.error;
      setConversations(list);
      setError(svcError);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (timestamp: number): string => {
    const d = new Date(timestamp);
    const now = new Date();
    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();

    if (isToday) {
      const hours = d.getHours().toString().padStart(2, '0');
      const mins = d.getMinutes().toString().padStart(2, '0');
      return `${hours}:${mins}`;
    }

    const diffDays = Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 7) {
      const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      return weekdays[d.getDay()];
    }

    return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
  };

  const renderRichPreview = (text: string) => {
    const parts = text.split('**');
    return (
      <Text
        style={[styles.previewText, { color: theme.colors.textSecondary }]}
        numberOfLines={1}
      >
        {parts.map((part, index) => (
          <Text key={index} style={index % 2 === 1 ? styles.boldPreview : undefined}>
            {part}
          </Text>
        ))}
      </Text>
    );
  };

  const handleTapConversation = (item: Conversation) => {
    FeeddoInternal.instance.conversationService.markAsRead(item.id);
    onOpenConversation(item);
  };

  const onPrimaryColor = theme.isDark ? '#000000' : '#FFFFFF';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* AppBar */}
      <View
        style={[
          styles.appBar,
          {
            backgroundColor: theme.colors.appBarBackground,
          },
        ]}
      >
        <TouchableOpacity activeOpacity={0.8} onPress={onBack} style={styles.backButton}>
          <FeeddoIcon name="arrow_back" size={20} color={theme.colors.iconColor} />
        </TouchableOpacity>
        <Text style={[styles.appBarTitle, { color: theme.colors.textPrimary }]}>
          Messages
        </Text>
      </View>

      {/* List */}
      {isLoading && conversations.length === 0 ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : error && conversations.length === 0 ? (
        <View style={styles.centerContainer}>
          <Text style={[styles.errorText, { color: theme.colors.textPrimary }]}>
            {`Error: ${error}`}
          </Text>
          <TouchableOpacity onPress={loadConversations} style={styles.retryButton}>
            <Text style={[styles.retryText, { color: theme.colors.primary }]}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : conversations.length === 0 ? (
        <View style={styles.centerContainer}>
          <Text style={[styles.emptyText, { color: theme.colors.textPrimary }]}>
            No messages yet
          </Text>
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          ItemSeparatorComponent={() => (
            <View style={[styles.separator, { backgroundColor: theme.colors.divider }]} />
          )}
          renderItem={({ item }) => {
            const firstLetter = (() => {
              const name = item.displayName?.trim() || item.title?.trim();
              return name && name.length > 0 ? name[0].toUpperCase() : '?';
            })();

            return (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => handleTapConversation(item)}
                style={styles.conversationItem}
              >
                {/* Avatar */}
                <View
                  style={[
                    styles.avatar,
                    { backgroundColor: `${theme.colors.primary}1A` },
                  ]}
                >
                  <Text style={[styles.avatarText, { color: theme.colors.primary }]}>
                    {firstLetter}
                  </Text>
                </View>

                {/* Content */}
                <View style={styles.itemContent}>
                  <View style={styles.topRow}>
                    <Text
                      style={[styles.itemTitle, { color: theme.colors.textPrimary }]}
                      numberOfLines={1}
                    >
                      {item.displayName || item.title || 'Conversation'}
                    </Text>
                    <Text style={[styles.itemTime, { color: theme.colors.textSecondary }]}>
                      {formatDate(item.lastMessageAt)}
                    </Text>
                  </View>

                  <View style={styles.previewRow}>
                    {renderRichPreview(item.lastMessagePreview || 'No messages')}

                    {item.unreadMessages > 0 && (
                      <View style={styles.unreadBadge}>
                        <Text style={styles.unreadBadgeText}>
                          {item.unreadMessages}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Status Chips */}
                  {(item.status === 'resolved' || item.hasTicket || item.hasTask) && (
                    <View style={styles.statusChipsRow}>
                      {item.status === 'resolved' && (
                        <View style={[styles.chip, { backgroundColor: 'rgba(34, 197, 94, 0.1)' }]}>
                          <FeeddoIcon name="check_circle" size={12} color={theme.colors.success} />
                          <Text style={[styles.chipText, { color: theme.colors.success }]}>
                            Resolved
                          </Text>
                        </View>
                      )}

                      {item.hasTicket && (
                        <View style={[styles.chip, { backgroundColor: 'rgba(59, 130, 246, 0.1)' }]}>
                          <FeeddoIcon name="ticket" size={12} color="#3B82F6" />
                          <Text style={[styles.chipText, { color: '#3B82F6' }]}>
                            {`Ticket: ${item.ticketStatus || 'Open'}`}
                          </Text>
                        </View>
                      )}

                      {item.hasTask && (
                        <View style={[styles.chip, { backgroundColor: 'rgba(245, 158, 11, 0.1)' }]}>
                          <FeeddoIcon name="lightbulb" size={12} color="#F59E0B" />
                          <Text style={[styles.chipText, { color: '#F59E0B' }]}>
                            Task
                          </Text>
                        </View>
                      )}
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* FAB to compose new message */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => onOpenConversation(null)}
        style={[
          styles.fab,
          {
            backgroundColor: theme.colors.primary,
            shadowColor: theme.colors.primary,
          },
        ]}
      >
        <FeeddoIcon name="edit" size={20} color={onPrimaryColor} />
      </TouchableOpacity>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  backButton: {
    padding: 6,
    marginRight: 10,
  },
  appBarTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  errorText: {
    fontSize: 14,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  retryText: {
    fontSize: 15,
    fontWeight: '600',
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
  },
  conversationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '700',
  },
  itemContent: {
    flex: 1,
    marginLeft: 12,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  itemTime: {
    fontSize: 12,
    marginLeft: 8,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  previewText: {
    fontSize: 14,
    flex: 1,
  },
  boldPreview: {
    fontWeight: '700',
  },
  unreadBadge: {
    backgroundColor: '#EF4444',
    borderRadius: 11,
    minWidth: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    marginLeft: 8,
  },
  unreadBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  statusChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    flexWrap: 'wrap',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginRight: 8,
    marginTop: 2,
  },
  chipText: {
    fontSize: 10,
    fontWeight: '500',
    marginLeft: 5,
  },
  separator: {
    height: 1,
    marginLeft: 68,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
});
