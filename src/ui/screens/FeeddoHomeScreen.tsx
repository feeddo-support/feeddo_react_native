import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  SafeAreaView,
  Platform,
  Alert,
} from 'react-native';
import { FeeddoTheme } from '../../theme/FeeddoTheme';
import { FeeddoIcon } from '../components/FeeddoIcon';
import { TaskCard } from '../components/TaskCard';
import { TicketCard } from '../components/TicketCard';
import { TaskDetailsSheet } from '../components/TaskDetailsSheet';
import { TicketDetailsSheet } from '../components/TicketDetailsSheet';
import { NotificationsSheet } from '../components/NotificationsSheet';
import { HomeData } from '../../models/HomeData';
import { Conversation } from '../../models/Conversation';
import { Task } from '../../models/Task';
import { Ticket } from '../../models/Ticket';
import { StorageHelper } from '../../utils/StorageHelper';
import { FeeddoInternal } from '../../FeeddoClient';

interface FeeddoHomeScreenProps {
  theme: FeeddoTheme;
  isActive?: boolean;
  onClose?: () => void;
  onNavigateToMessages: () => void;
  onNavigateToTickets: () => void;
  onNavigateToTasks: () => void;
  onNavigateToChat: (conversation?: Conversation | null) => void;
}

export const FeeddoHomeScreen: React.FC<FeeddoHomeScreenProps> = ({
  theme,
  isActive = true,
  onClose,
  onNavigateToMessages,
  onNavigateToTickets,
  onNavigateToTasks,
  onNavigateToChat,
}) => {
  const [homeData, setHomeData] = useState<HomeData | null>(null);
  const [showNotificationsSheet, setShowNotificationsSheet] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [showUsernameModal, setShowUsernameModal] = useState(false);
  const [userNameInput, setUserNameInput] = useState('');
  const [, setRerender] = useState({});
  const wasActive = useRef(isActive);

  useEffect(() => {
    checkUsernamePrompt();
    loadHomeData();

    const unsubscribeConv = FeeddoInternal.instance.conversationService.addListener(() => {
      setRerender({});
    });

    const unsubscribeNotif = FeeddoInternal.instance.subscribeNotifications(() => {
      loadHomeData();
    });

    return () => {
      unsubscribeConv();
      unsubscribeNotif();
    };
  }, []);

  useEffect(() => {
    if (isActive && !wasActive.current) {
      loadHomeData();
    }
    wasActive.current = isActive;
  }, [isActive]);

  const checkUsernamePrompt = async () => {
    const name = await StorageHelper.getUserName();
    if (!name || name.trim().length === 0) {
      setShowUsernameModal(true);
    }
  };

  const loadHomeData = async () => {
    try {
      const data = await FeeddoInternal.instance.getHomeData();
      if (data.recentConversation) {
        FeeddoInternal.instance.conversationService.updateConversation(data.recentConversation);
      }
      setHomeData(data);
    } catch (e) {
      console.warn('Feeddo: Failed to load home data:', e);
    }
  };

  const handleSaveUsername = async () => {
    const trimmed = userNameInput.trim();
    if (trimmed.length === 0) return;
    setShowUsernameModal(false);
    try {
      await FeeddoInternal.instance.updateUser({ userName: trimmed });
    } catch (e) {
      console.warn('Feeddo: Failed to save username:', e);
    }
  };

  const handleOpenConversationById = async (convId: string) => {
    try {
      const cached = FeeddoInternal.instance.conversationService.conversations.find(
        (c) => c.id === convId
      );
      const conv =
        cached ?? (await FeeddoInternal.instance.apiService.getConversation(convId));
      onNavigateToChat(conv);
    } catch (e: any) {
      Alert.alert('Error', `Failed to open conversation: ${e?.message || e}`);
    }
  };

  const formatTimeAgo = (timestamp: number): string => {
    const diff = Math.floor((Date.now() - timestamp) / 1000);
    if (diff < 60) return 'Just now';
    if (diff < 3600) {
      const mins = Math.floor(diff / 60);
      return `${mins} ${mins === 1 ? 'minute' : 'minutes'} ago`;
    }
    if (diff < 86400) {
      const hrs = Math.floor(diff / 3600);
      return `${hrs} ${hrs === 1 ? 'hour' : 'hours'} ago`;
    }
    if (diff < 7 * 86400) {
      const days = Math.floor(diff / 86400);
      return `${days} ${days === 1 ? 'day' : 'days'} ago`;
    }
    const weeks = Math.floor(diff / (7 * 86400));
    return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`;
  };

  // Find active conversation to display
  const activeServiceConv = FeeddoInternal.instance.conversationService.conversations.find(
    (c) => c.status !== 'resolved'
  );

  let displayConversation = activeServiceConv;
  if (!displayConversation && homeData?.recentConversation) {
    if (homeData.recentConversation.status !== 'resolved') {
      displayConversation = homeData.recentConversation;
    }
  }

  const hasRecentActivity = Boolean(
    homeData?.recentTask || homeData?.recentTicket || displayConversation
  );

  const onPrimaryColor = theme.isDark ? '#000000' : '#FFFFFF';
  const unreadMsgCount = FeeddoInternal.instance.conversationService.unreadMessageCount;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.bodyWrapper}>
        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Greetings Section */}
          <View style={styles.greetingSection}>
            <Text style={[styles.greetingTitle, { color: theme.colors.textPrimary }]}>
              Hi there 👋
            </Text>
            <Text style={[styles.greetingSubtitle, { color: theme.colors.textSecondary }]}>
              How can we help you today?
            </Text>
          </View>

          {/* Primary Action Card (When no recent activity) */}
          {!hasRecentActivity && (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => onNavigateToChat(null)}
              style={[
                styles.primaryActionCard,
                { backgroundColor: theme.colors.primary },
              ]}
            >
              <View
                style={[
                  styles.primaryIconBox,
                  { backgroundColor: `${onPrimaryColor}26` },
                ]}
              >
                <FeeddoIcon name="send" size={20} color={onPrimaryColor} />
              </View>

              <View style={styles.primaryTextContainer}>
                <Text style={[styles.primaryTitle, { color: onPrimaryColor }]}>
                  Send us a message
                </Text>
                <Text style={[styles.primarySubtitle, { color: `${onPrimaryColor}CC` }]}>
                  We're here to help
                </Text>
              </View>

              <FeeddoIcon name="arrow_forward" size={20} color={onPrimaryColor} />
            </TouchableOpacity>
          )}

          {/* Quick Actions Section */}
          <Text style={[styles.sectionHeading, { color: theme.colors.textPrimary }]}>
            Quick Actions
          </Text>

          {/* Messages Card */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onNavigateToMessages}
            style={[
              styles.menuCard,
              {
                backgroundColor: theme.colors.cardBackground,
                borderColor: `${theme.colors.divider}4D`,
              },
            ]}
          >
            <View style={[styles.menuIconContainer, { backgroundColor: 'rgba(59, 130, 246, 0.12)' }]}>
              <FeeddoIcon name="chat" size={20} color="#3B82F6" />
            </View>

            <View style={styles.menuTextContainer}>
              <View style={styles.menuTitleRow}>
                <Text style={[styles.menuTitle, { color: theme.colors.cardText }]}>
                  Messages
                </Text>
                {unreadMsgCount > 0 && (
                  <View style={styles.countBadge}>
                    <Text style={styles.countBadgeText}>
                      {unreadMsgCount > 99 ? '99+' : unreadMsgCount}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={[styles.menuSubtitle, { color: theme.colors.textSecondary }]}>
                View your conversations
              </Text>
            </View>

            <FeeddoIcon
              name="chevron_right"
              size={22}
              color={`${theme.colors.textSecondary}4D`}
            />
          </TouchableOpacity>

          {/* Community Board Card */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onNavigateToTasks}
            style={[
              styles.menuCard,
              {
                backgroundColor: theme.colors.cardBackground,
                borderColor: `${theme.colors.divider}4D`,
              },
            ]}
          >
            <View style={[styles.menuIconContainer, { backgroundColor: 'rgba(245, 158, 11, 0.12)' }]}>
              <FeeddoIcon name="lightbulb" size={20} color="#F59E0B" />
            </View>

            <View style={styles.menuTextContainer}>
              <Text style={[styles.menuTitle, { color: theme.colors.cardText }]}>
                Community Board
              </Text>
              <Text style={[styles.menuSubtitle, { color: theme.colors.textSecondary }]}>
                Suggest features or report bugs
              </Text>
            </View>

            <FeeddoIcon
              name="chevron_right"
              size={22}
              color={`${theme.colors.textSecondary}4D`}
            />
          </TouchableOpacity>

          {/* Tickets Card */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onNavigateToTickets}
            style={[
              styles.menuCard,
              {
                backgroundColor: theme.colors.cardBackground,
                borderColor: `${theme.colors.divider}4D`,
              },
            ]}
          >
            <View style={[styles.menuIconContainer, { backgroundColor: 'rgba(168, 85, 247, 0.12)' }]}>
              <FeeddoIcon name="ticket" size={20} color="#A855F7" />
            </View>

            <View style={styles.menuTextContainer}>
              <Text style={[styles.menuTitle, { color: theme.colors.cardText }]}>
                Tickets
              </Text>
              <Text style={[styles.menuSubtitle, { color: theme.colors.textSecondary }]}>
                Track your support tickets
              </Text>
            </View>

            <FeeddoIcon
              name="chevron_right"
              size={22}
              color={`${theme.colors.textSecondary}4D`}
            />
          </TouchableOpacity>

          {/* Recent Activity Section */}
          {hasRecentActivity && (
            <View style={styles.recentActivitySection}>
              <Text style={[styles.sectionHeading, { color: theme.colors.textPrimary }]}>
                Recent Activity
              </Text>

              {/* Recent Conversation */}
              {Boolean(displayConversation) && (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => onNavigateToChat(displayConversation)}
                  style={[
                    styles.recentConversationCard,
                    {
                      backgroundColor: theme.colors.cardBackground,
                      borderColor: `${theme.colors.divider}4D`,
                    },
                  ]}
                >
                  <View style={styles.recentConvTop}>
                    <View style={[styles.menuIconContainer, { backgroundColor: 'rgba(59, 130, 246, 0.12)' }]}>
                      <FeeddoIcon name="chat" size={20} color="#3B82F6" />
                    </View>

                    <View style={styles.recentConvTitleContainer}>
                      <View style={styles.recentConvTitleRow}>
                        <Text
                          style={[styles.recentConvTitle, { color: theme.colors.cardText }]}
                          numberOfLines={1}
                        >
                          {displayConversation!.displayName ||
                            displayConversation!.title ||
                            'Conversation'}
                        </Text>
                        {displayConversation!.unreadMessages > 0 && (
                          <View style={styles.countBadge}>
                            <Text style={styles.countBadgeText}>
                              {displayConversation!.unreadMessages > 99
                                ? '99+'
                                : displayConversation!.unreadMessages}
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text style={[styles.recentConvTime, { color: theme.colors.textSecondary }]}>
                        {formatTimeAgo(displayConversation!.lastMessageAt)}
                      </Text>
                    </View>

                    <FeeddoIcon
                      name="chevron_right"
                      size={22}
                      color={`${theme.colors.textSecondary}4D`}
                    />
                  </View>

                  {Boolean(displayConversation!.lastMessagePreview) && (
                    <Text
                      style={[styles.recentConvPreview, { color: theme.colors.textSecondary }]}
                      numberOfLines={2}
                    >
                      {displayConversation!.lastMessagePreview}
                    </Text>
                  )}
                </TouchableOpacity>
              )}

              {/* Recent Ticket */}
              {Boolean(homeData?.recentTicket) && (
                <View style={{ marginBottom: 14 }}>
                  <TicketCard
                    ticket={homeData!.recentTicket!}
                    theme={theme}
                    onTap={() => setSelectedTicket(homeData!.recentTicket!)}
                  />
                </View>
              )}

              {/* Recent Task */}
              {Boolean(homeData?.recentTask) && (
                <View style={{ marginBottom: 14 }}>
                  <TaskCard
                    task={homeData!.recentTask!}
                    theme={theme}
                    onTap={() => setSelectedTask(homeData!.recentTask!)}
                  />
                </View>
              )}
            </View>
          )}

          {/* Footer */}
          <View style={styles.footerContainer}>
            <Text style={[styles.footerText, { color: `${theme.colors.textSecondary}66` }]}>
              Powered by{' '}
              <Text style={{ fontWeight: '600', color: `${theme.colors.textSecondary}99` }}>
                {FeeddoInternal.instance.chatBotName}
              </Text>
            </Text>
          </View>
        </ScrollView>

        {/* Top-Right Floating Controls (matching Flutter Positioned buttons) */}
        <View style={styles.floatingControls}>
          <View style={styles.notifButtonWrapper}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setShowNotificationsSheet(true)}
              style={[
                styles.iconCardButton,
                {
                  backgroundColor: theme.colors.cardBackground,
                  borderColor: `${theme.colors.divider}33`,
                },
              ]}
            >
              <FeeddoIcon name="notifications" size={20} color={theme.colors.textPrimary} />
            </TouchableOpacity>
            {homeData && homeData.unreadNotificationCount > 0 && (
              <View style={styles.notifBadge} pointerEvents="none">
                <Text style={styles.notifBadgeText}>
                  {homeData.unreadNotificationCount > 99
                    ? '99+'
                    : homeData.unreadNotificationCount}
                </Text>
              </View>
            )}
          </View>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={onClose}
            style={[
              styles.iconCardButton,
              {
                backgroundColor: theme.colors.cardBackground,
                borderColor: `${theme.colors.divider}33`,
                marginLeft: 14,
              },
            ]}
          >
            <FeeddoIcon name="close" size={20} color={theme.colors.closeButtonColor} />
          </TouchableOpacity>
        </View>

        {/* Floating Action Button (when recent activity exists) */}
        {hasRecentActivity && (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => onNavigateToChat(null)}
            style={[
              styles.fab,
              {
                backgroundColor: theme.colors.primary,
                shadowColor: theme.colors.primary,
              },
            ]}
          >
            <FeeddoIcon name="edit" size={22} color={onPrimaryColor} />
          </TouchableOpacity>
        )}
      </View>

      {/* Sheets / Modals */}
      <NotificationsSheet
        visible={showNotificationsSheet}
        onClose={() => {
          setShowNotificationsSheet(false);
          loadHomeData();
        }}
        theme={theme}
      />

      <TaskDetailsSheet
        visible={Boolean(selectedTask)}
        task={selectedTask ?? undefined}
        onClose={() => setSelectedTask(null)}
        onOpenConversation={(convId) => {
          setSelectedTask(null);
          handleOpenConversationById(convId);
        }}
        onTaskUpdated={() => {
          loadHomeData();
        }}
        theme={theme}
      />

      <TicketDetailsSheet
        visible={Boolean(selectedTicket)}
        ticket={selectedTicket ?? undefined}
        onClose={() => setSelectedTicket(null)}
        onOpenConversation={(convId) => {
          setSelectedTicket(null);
          handleOpenConversationById(convId);
        }}
        theme={theme}
      />

      {/* Username Modal */}
      <Modal visible={showUsernameModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalContent, { backgroundColor: theme.colors.surface }]}>
            <Text style={[styles.modalTitle, { color: theme.colors.textPrimary }]}>
              Welcome!
            </Text>
            <Text style={[styles.modalSubtitle, { color: theme.colors.textSecondary }]}>
              Please enter your name to get started
            </Text>

            <TextInput
              value={userNameInput}
              onChangeText={setUserNameInput}
              placeholder="Your name"
              placeholderTextColor={theme.colors.textSecondary}
              style={[
                styles.modalInput,
                {
                  backgroundColor: theme.colors.background,
                  borderColor: theme.colors.border,
                  color: theme.colors.textPrimary,
                },
              ]}
              autoFocus
              onSubmitEditing={handleSaveUsername}
            />

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleSaveUsername}
              style={[styles.modalButton, { backgroundColor: theme.colors.primary }]}
            >
              <Text style={[styles.modalButtonText, { color: onPrimaryColor }]}>
                Continue
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  bodyWrapper: {
    flex: 1,
    position: 'relative',
  },
  floatingControls: {
    position: 'absolute',
    top: Platform.OS === 'android' ? 14 : 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 10,
  },
  notifButtonWrapper: {
    position: 'relative',
  },
  iconCardButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  notifBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: '#EF4444',
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  notifBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 14 : 8,
    paddingBottom: 80,
  },
  greetingSection: {
    marginTop: 32,
    marginBottom: 36,
  },
  greetingTitle: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -1.0,
  },
  greetingSubtitle: {
    fontSize: 17,
    marginTop: 12,
    letterSpacing: -0.2,
  },
  primaryActionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderRadius: 16,
    marginBottom: 32,
  },
  primaryIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryTextContainer: {
    flex: 1,
    marginLeft: 16,
  },
  primaryTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  primarySubtitle: {
    fontSize: 14,
    marginTop: 2,
    letterSpacing: -0.1,
  },
  sectionHeading: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.5,
    marginBottom: 20,
  },
  menuCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  menuIconContainer: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextContainer: {
    flex: 1,
    marginLeft: 16,
  },
  menuTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  menuSubtitle: {
    fontSize: 14,
    marginTop: 4,
    letterSpacing: -0.1,
  },
  countBadge: {
    backgroundColor: '#EF4444',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginLeft: 8,
  },
  countBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  recentActivitySection: {
    marginTop: 22,
  },
  recentConversationCard: {
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  recentConvTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  recentConvTitleContainer: {
    flex: 1,
    marginLeft: 14,
  },
  recentConvTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  recentConvTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  recentConvTime: {
    fontSize: 13,
    marginTop: 4,
  },
  recentConvPreview: {
    fontSize: 14,
    marginTop: 14,
    lineHeight: 20,
    letterSpacing: -0.1,
  },
  footerContainer: {
    alignItems: 'center',
    marginTop: 48,
    marginBottom: 24,
  },
  footerText: {
    fontSize: 13,
    letterSpacing: -0.1,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalContent: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 16,
    padding: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  modalSubtitle: {
    fontSize: 14,
    marginTop: 6,
    marginBottom: 18,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  modalButton: {
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 18,
  },
  modalButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
