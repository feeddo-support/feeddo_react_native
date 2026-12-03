import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Modal,
  SafeAreaView,
} from 'react-native';
import { Ticket } from '../../models/Ticket';
import { FeeddoTheme } from '../../theme/FeeddoTheme';
import { FeeddoIcon } from './FeeddoIcon';
import { FeeddoInternal } from '../../FeeddoClient';

interface TicketDetailsSheetProps {
  visible: boolean;
  ticketId?: string;
  ticket?: Ticket;
  onClose: () => void;
  onOpenConversation?: (conversationId: string) => void;
  theme: FeeddoTheme;
}

export const TicketDetailsSheet: React.FC<TicketDetailsSheetProps> = ({
  visible,
  ticketId,
  ticket: initialTicket,
  onClose,
  onOpenConversation,
  theme,
}) => {
  const [ticket, setTicket] = useState<Ticket | null>(initialTicket ?? null);
  const [isLoading, setIsLoading] = useState<boolean>(!initialTicket);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);

    if (initialTicket) {
      setTicket(initialTicket);
      setIsLoading(false);
    } else {
      setTicket(null);
      setIsLoading(true);
      if (ticketId) {
        loadTicket(ticketId);
      }
    }
  }, [visible, ticketId, initialTicket?.id]);

  const loadTicket = async (targetId?: string) => {
    const id = targetId || ticketId || initialTicket?.id || ticket?.id;
    if (!id) return;

    try {
      setIsLoading(true);
      setError(null);
      await FeeddoInternal.instance.ensureUserInitialized();
      const loaded = await FeeddoInternal.instance.getTicket(id);
      setTicket(loaded);
    } catch (e: any) {
      setError(e?.message || 'Failed to load ticket');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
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

          {isLoading ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
          ) : error && !ticket ? (
            <View style={styles.centerContainer}>
              <Text style={[styles.errorText, { color: theme.colors.error }]}>
                Failed to load ticket
              </Text>
              <TouchableOpacity
                onPress={() => loadTicket(ticketId || initialTicket?.id)}
                style={styles.retryButton}
              >
                <Text style={[styles.retryText, { color: theme.colors.primary }]}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : !ticket ? (
            <View style={styles.centerContainer}>
              <Text style={{ color: theme.colors.textPrimary }}>Ticket not found</Text>
            </View>
          ) : (
            <ScrollView style={styles.scrollContent} contentContainerStyle={styles.scrollInner}>
              {/* Header */}
              <View style={styles.headerRow}>
                <View style={styles.ticketBadgeRow}>
                  <FeeddoIcon name="ticket" size={20} color="#3B82F6" />
                  <Text style={[styles.ticketBadgeText, { color: theme.colors.textSecondary }]}>
                    SUPPORT TICKET
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor: ticket.isResolved
                        ? 'rgba(34, 197, 94, 0.1)'
                        : 'rgba(245, 158, 11, 0.1)',
                      borderColor: ticket.isResolved
                        ? 'rgba(34, 197, 94, 0.2)'
                        : 'rgba(245, 158, 11, 0.2)',
                    },
                  ]}
                >
                  <FeeddoIcon
                    name={ticket.isResolved ? 'check_circle' : 'pending'}
                    size={14}
                    color={ticket.isResolved ? theme.colors.success : '#F59E0B'}
                  />
                  <Text
                    style={[
                      styles.statusPillText,
                      { color: ticket.isResolved ? theme.colors.success : '#F59E0B' },
                    ]}
                  >
                    {ticket.isResolved ? 'RESOLVED' : 'OPEN'}
                  </Text>
                </View>
              </View>

              {/* Title */}
              <Text style={[styles.title, { color: theme.colors.textPrimary }]}>
                {ticket.title}
              </Text>

              {/* Description */}
              <Text style={[styles.description, { color: theme.colors.textSecondary }]}>
                {ticket.description}
              </Text>

              {/* Support team notice banner */}
              {!ticket.isResolved && (
                <View style={styles.infoBanner}>
                  <FeeddoIcon name="info" size={20} color="#3B82F6" />
                  <Text style={[styles.infoBannerText, { color: theme.colors.textPrimary }]}>
                    Our support team is working on your ticket and will respond soon.
                  </Text>
                </View>
              )}

              {/* View Conversation button (only for ticket owner, matching Flutter) */}
              {ticket.isOwner && Boolean(ticket.conversationId) && (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    onClose();
                    if (ticket.conversationId) {
                      onOpenConversation?.(ticket.conversationId);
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
            </ScrollView>
          )}
        </SafeAreaView>
      </View>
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
  ticketBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ticketBadgeText: {
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 8,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    marginTop: 24,
    lineHeight: 28,
  },
  description: {
    fontSize: 16,
    marginTop: 16,
    lineHeight: 25,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    padding: 16,
    borderRadius: 12,
    marginTop: 24,
  },
  infoBannerText: {
    fontSize: 14,
    marginLeft: 12,
    flex: 1,
    lineHeight: 20,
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
});
