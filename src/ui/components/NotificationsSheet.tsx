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
import { FeeddoNotification } from '../../models/FeeddoNotification';
import { FeeddoTheme } from '../../theme/FeeddoTheme';
import { FeeddoIcon } from './FeeddoIcon';
import { FeeddoInternal } from '../../FeeddoClient';
import { Feeddo } from '../../Feeddo';

interface NotificationsSheetProps {
  visible: boolean;
  onClose: () => void;
  theme: FeeddoTheme;
}

export const NotificationsSheet: React.FC<NotificationsSheetProps> = ({
  visible,
  onClose,
  theme,
}) => {
  const [notifications, setNotifications] = useState<FeeddoNotification[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      loadNotifications();
    }
  }, [visible]);

  const loadNotifications = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const userId = await FeeddoInternal.instance.ensureUserInitialized();
      if (!userId) {
        throw new Error('User not initialized');
      }
      const list = await FeeddoInternal.instance.apiService.getNotifications(userId);
      setNotifications(list);
    } catch (e: any) {
      setError(e?.message || 'Failed to load notifications');
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (timestamp: number): string => {
    const d = new Date(timestamp);
    const now = new Date();
    const diff = Math.floor((now.getTime() - d.getTime()) / 1000);

    if (diff < 86400 && d.getDate() === now.getDate()) {
      const hours = d.getHours();
      const mins = d.getMinutes().toString().padStart(2, '0');
      const ampm = hours >= 12 ? 'PM' : 'AM';
      const h12 = hours % 12 === 0 ? 12 : hours % 12;
      return `${h12}:${mins} ${ampm}`;
    }

    const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    if (diff < 7 * 86400) {
      return weekdays[d.getDay()];
    }

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[d.getMonth()]} ${d.getDate()}`;
  };

  const handleNotificationPress = (notif: FeeddoNotification) => {
    onClose();
    if (notif.data) {
      Feeddo.handleNotificationTap(notif.data, { theme });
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
            { backgroundColor: theme.colors.background },
          ]}
        >
          {/* Drag Handle */}
          <View style={styles.handleContainer}>
            <View
              style={[
                styles.handleBar,
                { backgroundColor: `${theme.colors.textSecondary}33` },
              ]}
            />
          </View>

          {/* Header */}
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.colors.textPrimary }]}>
              Notifications
            </Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <FeeddoIcon name="close" size={20} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Content */}
          {isLoading ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
          ) : error ? (
            <View style={styles.emptyContainer}>
              <FeeddoIcon name="error" size={48} color={theme.colors.error} />
              <Text style={[styles.errorText, { color: theme.colors.textPrimary }]}>
                {error}
              </Text>
              <TouchableOpacity onPress={loadNotifications} style={styles.retryButton}>
                <Text style={[styles.retryText, { color: theme.colors.primary }]}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : notifications.length === 0 ? (
            <View style={styles.emptyContainer}>
              <FeeddoIcon
                name="notifications"
                size={64}
                color={`${theme.colors.textSecondary}80`}
              />
              <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
                No notifications yet
              </Text>
            </View>
          ) : (
            <ScrollView style={styles.listContent}>
              {notifications.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.8}
                  onPress={() => handleNotificationPress(item)}
                  style={[
                    styles.notificationItem,
                    {
                      backgroundColor: theme.colors.cardBackground,
                      borderColor: `${theme.colors.border}80`,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.iconCircle,
                      { backgroundColor: `${theme.colors.primary}1A` },
                    ]}
                  >
                    <FeeddoIcon
                      name="notifications"
                      size={20}
                      color={theme.colors.primary}
                    />
                  </View>

                  <View style={styles.itemTextContainer}>
                    <View style={styles.itemTitleRow}>
                      <Text
                        style={[
                          styles.itemTitle,
                          { color: theme.colors.textPrimary },
                        ]}
                      >
                        {item.title || 'Notification'}
                      </Text>
                      <Text
                        style={[
                          styles.itemDate,
                          { color: theme.colors.textSecondary },
                        ]}
                      >
                        {formatDate(item.createdAt)}
                      </Text>
                    </View>

                    {Boolean(item.body) && (
                      <Text
                        style={[
                          styles.itemBody,
                          { color: theme.colors.textSecondary },
                        ]}
                      >
                        {item.body}
                      </Text>
                    )}
                  </View>
                </TouchableOpacity>
              ))}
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
    height: '80%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
  handleContainer: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 8,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    paddingBottom: 40,
  },
  emptyText: {
    fontSize: 16,
    marginTop: 16,
  },
  errorText: {
    fontSize: 16,
    marginTop: 16,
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
  listContent: {
    flex: 1,
    padding: 16,
  },
  notificationItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTextContainer: {
    flex: 1,
    marginLeft: 12,
  },
  itemTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  itemDate: {
    fontSize: 12,
    marginLeft: 8,
  },
  itemBody: {
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
});
