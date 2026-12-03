import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  StyleSheet,
  useWindowDimensions,
  Alert,
} from 'react-native';
import { FeeddoTheme } from '../theme/FeeddoTheme';
import { Conversation } from '../models/Conversation';
import { FeeddoHomeScreen } from './screens/FeeddoHomeScreen';
import { FeeddoChatScreen } from './screens/FeeddoChatScreen';
import { FeeddoMessagesScreen } from './screens/FeeddoMessagesScreen';
import { FeeddoTicketsScreen } from './screens/FeeddoTicketsScreen';
import { FeeddoTasksScreen } from './screens/FeeddoTasksScreen';
import { DesktopConstraints, FeeddoInternal } from '../FeeddoClient';

export type FeeddoScreenName = 'home' | 'chat' | 'messages' | 'tickets' | 'tasks';

interface StackEntry {
  key: string;
  screen: FeeddoScreenName;
  conversation?: Conversation | null;
  initialMessage?: string;
  taskId?: string;
}

interface FeeddoModalProps {
  visible: boolean;
  initialScreen?: FeeddoScreenName;
  initialConversation?: Conversation | null;
  initialChatMessage?: string;
  initialTaskId?: string;
  theme?: FeeddoTheme;
  useSmallWindowOnDesktop?: boolean;
  desktopConstraints?: DesktopConstraints;
  navigationId?: number;
  onClose: () => void;
}

export const FeeddoModal: React.FC<FeeddoModalProps> = ({
  visible,
  initialScreen = 'home',
  initialConversation = null,
  initialChatMessage,
  initialTaskId,
  theme: customTheme,
  useSmallWindowOnDesktop = true,
  desktopConstraints,
  navigationId,
  onClose,
}) => {
  const theme = customTheme ?? FeeddoTheme.dark();
  const { width } = useWindowDimensions();
  const isLargeScreen = width > 600;
  const entryCounter = useRef(0);
  const wasVisible = useRef(false);

  const makeEntry = (
    screen: FeeddoScreenName,
    opts?: {
      conversation?: Conversation | null;
      initialMessage?: string;
      taskId?: string;
    }
  ): StackEntry => {
    entryCounter.current += 1;
    return {
      key: `${screen}_${entryCounter.current}`,
      screen,
      conversation: opts?.conversation ?? null,
      initialMessage: opts?.initialMessage,
      taskId: opts?.taskId,
    };
  };

  const [stack, setStack] = useState<StackEntry[]>(() => [
    makeEntry(initialScreen, {
      conversation: initialConversation,
      initialMessage: initialChatMessage,
      taskId: initialTaskId,
    }),
  ]);

  useEffect(() => {
    if (visible) {
      const rootEntry = makeEntry(initialScreen, {
        conversation: initialConversation,
        initialMessage: initialChatMessage,
        taskId: initialTaskId,
      });

      if (!wasVisible.current) {
        setStack([rootEntry]);
        if (FeeddoInternal.isInitialized) {
          FeeddoInternal.instance.ensureUserInitialized().catch(() => {});
          FeeddoInternal.instance
            .connectWebSocket(initialScreen === 'chat' ? initialConversation?.id : undefined)
            .catch(() => {});
        }
      } else if (navigationId !== undefined) {
        // Notification tap or Feeddo.show* while modal is already open
        setStack((prev) => [...prev, rootEntry]);
      }
      wasVisible.current = true;
    } else {
      wasVisible.current = false;
      if (FeeddoInternal.isInitialized) {
        FeeddoInternal.instance.disconnectWebSocket();
      }
    }
  }, [visible, navigationId]);

  const pushScreen = (
    screen: FeeddoScreenName,
    opts?: {
      conversation?: Conversation | null;
      initialMessage?: string;
      taskId?: string;
    }
  ) => {
    setStack((prev) => [...prev, makeEntry(screen, opts)]);
  };

  const popScreen = () => {
    setStack((prev) => {
      if (prev.length <= 1) {
        onClose();
        return prev;
      }
      const next = prev.slice(0, -1);
      const nextTop = next[next.length - 1];
      if (FeeddoInternal.isInitialized && nextTop.screen !== 'chat') {
        FeeddoInternal.instance.connectWebSocket(undefined).catch(() => {});
      }
      return next;
    });
  };

  const openConversationById = async (convId: string) => {
    try {
      const cached = FeeddoInternal.instance.conversationService.conversations.find(
        (c) => c.id === convId
      );
      const conv =
        cached ?? (await FeeddoInternal.instance.apiService.getConversation(convId));
      pushScreen('chat', { conversation: conv });
    } catch (e: any) {
      Alert.alert('Error', `Failed to open conversation: ${e?.message || e}`);
    }
  };

  const renderEntry = (entry: StackEntry, isTop: boolean) => {
    switch (entry.screen) {
      case 'home':
        return (
          <FeeddoHomeScreen
            theme={theme}
            isActive={visible && isTop}
            onClose={onClose}
            onNavigateToMessages={() => pushScreen('messages')}
            onNavigateToTickets={() => pushScreen('tickets')}
            onNavigateToTasks={() => pushScreen('tasks')}
            onNavigateToChat={(conv) => pushScreen('chat', { conversation: conv })}
          />
        );
      case 'chat':
        return (
          <FeeddoChatScreen
            conversation={entry.conversation}
            initialMessage={entry.initialMessage}
            theme={theme}
            onBack={popScreen}
            onOpenConversation={(conv) => pushScreen('chat', { conversation: conv })}
          />
        );
      case 'messages':
        return (
          <FeeddoMessagesScreen
            theme={theme}
            isActive={visible && isTop}
            onBack={popScreen}
            onOpenConversation={(conv) => pushScreen('chat', { conversation: conv })}
          />
        );
      case 'tickets':
        return (
          <FeeddoTicketsScreen
            theme={theme}
            onBack={popScreen}
            onOpenConversation={openConversationById}
          />
        );
      case 'tasks':
        return (
          <FeeddoTasksScreen
            theme={theme}
            isActive={visible && isTop}
            initialTaskId={entry.taskId}
            onBack={popScreen}
            onOpenNewPost={() => {
              pushScreen('chat', {
                conversation: null,
                initialMessage:
                  'Describe about any feature you want to see in our app or report a bug.\nI will create it for you!',
              });
            }}
            onOpenConversation={openConversationById}
          />
        );
      default:
        return null;
    }
  };

  const isDesktopFloating = isLargeScreen && useSmallWindowOnDesktop;
  const windowWidth = desktopConstraints?.maxWidth ?? 400;
  const windowHeight = desktopConstraints?.maxHeight ?? 600;

  const renderStack = () => (
    <View style={styles.stackContainer}>
      {stack.map((entry, idx) => {
        const isTop = idx === stack.length - 1;
        return (
          <View
            key={entry.key}
            style={[
              styles.screenWrapper,
              !isTop && styles.hiddenScreen,
            ]}
            pointerEvents={isTop ? 'auto' : 'none'}
          >
            {renderEntry(entry, isTop)}
          </View>
        );
      })}
    </View>
  );

  return (
    <Modal
      visible={visible}
      transparent={isDesktopFloating}
      animationType={isDesktopFloating ? 'fade' : 'slide'}
      onRequestClose={popScreen}
    >
      {isDesktopFloating ? (
        <View style={styles.floatingOverlay}>
          <View
            style={[
              styles.floatingWindow,
              {
                width: windowWidth,
                height: windowHeight,
                backgroundColor: theme.colors.background,
                borderColor: theme.colors.border,
              },
            ]}
          >
            {renderStack()}
          </View>
        </View>
      ) : (
        <View style={[styles.fullScreen, { backgroundColor: theme.colors.background }]}>
          {renderStack()}
        </View>
      )}
    </Modal>
  );
};

const styles = StyleSheet.create({
  fullScreen: {
    flex: 1,
  },
  stackContainer: {
    flex: 1,
  },
  screenWrapper: {
    // Explicit 100% dimensions instead of absoluteFillObject: on RN Fabric Modals,
    // top/bottom: 0 can remain 0-height after RCTModalHostView resolves initial size.
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  hiddenScreen: {
    opacity: 0,
    zIndex: -1,
  },
  floatingOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    padding: 20,
    backgroundColor: 'transparent',
  },
  floatingWindow: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 12,
  },
});
