import React, { createContext, useContext, useState, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import {
  DesktopConstraints,
  FeeddoInternal,
  ModalState,
  InAppNotificationState,
} from './FeeddoClient';
import { FeeddoModal } from './ui/FeeddoModal';
import { FeeddoNotificationBadge } from './ui/components/FeeddoNotificationBadge';
import { FeeddoTheme } from './theme/FeeddoTheme';
import { Feeddo } from './Feeddo';

interface FeeddoContextValue {
  unreadCount: number;
  show: (options?: {
    theme?: FeeddoTheme;
    useSmallWindowOnDesktop?: boolean;
    desktopConstraints?: DesktopConstraints;
  }) => void;
  showCommunityBoard: (options?: { theme?: FeeddoTheme; taskId?: string }) => void;
}

const FeeddoContext = createContext<FeeddoContextValue>({
  unreadCount: 0,
  show: () => {},
  showCommunityBoard: () => {},
});

export const useFeeddo = () => useContext(FeeddoContext);

interface FeeddoProviderProps {
  children: React.ReactNode;
  theme?: FeeddoTheme;
}

export const FeeddoProvider: React.FC<FeeddoProviderProps> = ({
  children,
  theme: defaultTheme,
}) => {
  const [modalState, setModalState] = useState<ModalState>({
    visible: false,
    initialScreen: 'home',
  });

  const [notificationQueue, setNotificationQueue] = useState<InAppNotificationState[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  useEffect(() => {
    const unsubscribeModal = FeeddoInternal.onModalStateChange((st) => {
      setModalState(st);
    });

    const unsubscribeNotif = FeeddoInternal.onInAppNotification((st) => {
      if (!st.visible) return;
      setNotificationQueue((prev) => [...prev, st]);
    });

    const unsubscribeClear = FeeddoInternal.onClearNotifications(() => {
      setNotificationQueue([]);
    });

    const unsubscribeUnread = Feeddo.onUnreadCountChange((cnt) => {
      setUnreadCount(cnt);
    });

    setUnreadCount(Feeddo.unreadMessageCount);

    return () => {
      unsubscribeModal();
      unsubscribeNotif();
      unsubscribeClear();
      unsubscribeUnread();
    };
  }, []);

  const handleCloseModal = () => {
    FeeddoInternal.setModalState({
      visible: false,
      initialTaskId: undefined,
    });
  };

  const handleAdvanceNotificationQueue = () => {
    setNotificationQueue((prev) => prev.slice(1));
  };

  const currentNotification = notificationQueue[0];

  return (
    <FeeddoContext.Provider
      value={{
        unreadCount,
        show: Feeddo.show,
        showCommunityBoard: Feeddo.showCommunityBoard,
      }}
    >
      <View style={styles.container}>
        {children}

        {/* Global In-App Notification Slide Banner (queued sequentially like Flutter) */}
        {currentNotification && currentNotification.visible && (
          <FeeddoNotificationBadge
            key={`${currentNotification.title}-${currentNotification.timestamp ?? 0}-${notificationQueue.length}`}
            title={currentNotification.title}
            body={currentNotification.body}
            timestamp={currentNotification.timestamp}
            theme={currentNotification.theme ?? defaultTheme}
            duration={currentNotification.duration}
            onTap={() => {
              currentNotification.onTap?.();
            }}
            onDismiss={handleAdvanceNotificationQueue}
          />
        )}

        {/* Global Feeddo Support / Community Board Modal */}
        <FeeddoModal
          visible={modalState.visible}
          initialScreen={modalState.initialScreen}
          initialConversation={modalState.initialConversation}
          initialChatMessage={modalState.initialChatMessage}
          initialTaskId={modalState.initialTaskId}
          theme={modalState.theme ?? defaultTheme}
          useSmallWindowOnDesktop={modalState.useSmallWindowOnDesktop}
          desktopConstraints={modalState.desktopConstraints}
          navigationId={modalState.navigationId}
          onClose={handleCloseModal}
        />
      </View>
    </FeeddoContext.Provider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
