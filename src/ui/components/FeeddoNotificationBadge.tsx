import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  SafeAreaView,
  Platform,
} from 'react-native';
import { FeeddoTheme } from '../../theme/FeeddoTheme';
import { FeeddoIcon } from './FeeddoIcon';

interface FeeddoNotificationBadgeProps {
  title: string;
  body: string;
  timestamp?: number;
  onTap: () => void;
  onDismiss: () => void;
  theme?: FeeddoTheme;
  duration?: number; // ms
}

export const FeeddoNotificationBadge: React.FC<FeeddoNotificationBadgeProps> = ({
  title,
  body,
  timestamp = Date.now(),
  onTap,
  onDismiss,
  theme,
  duration = 10000,
}) => {
  const effectiveTheme = theme ?? FeeddoTheme.dark();
  const slideAnim = useRef(new Animated.Value(-100)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const isDismissingRef = useRef(false);

  useEffect(() => {
    isDismissingRef.current = false;

    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      dismiss();
    }, duration);

    return () => clearTimeout(timer);
  }, []);

  const dismiss = () => {
    if (isDismissingRef.current) return;
    isDismissingRef.current = true;

    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: -100,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onDismiss();
    });
  };

  const formatTimeAgo = (ts: number): string => {
    const diff = Math.floor((Date.now() - ts) / 1000);
    if (diff < 60) return 'Now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
    return `${Math.floor(diff / 86400)}d`;
  };

  return (
    <SafeAreaView style={styles.safeArea} pointerEvents="box-none">
      <Animated.View
        style={[
          styles.container,
          {
            backgroundColor: effectiveTheme.colors.cardBackground,
            borderColor: `${effectiveTheme.colors.border}80`,
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => {
            onTap();
            dismiss();
          }}
          style={styles.innerTouchable}
        >
          {/* Avatar Icon */}
          <View
            style={[
              styles.iconWrapper,
              { backgroundColor: `${effectiveTheme.colors.primary}1A` },
            ]}
          >
            <FeeddoIcon
              name="chat"
              size={18}
              color={effectiveTheme.colors.primary}
            />
          </View>

          {/* Content */}
          <View style={styles.textContainer}>
            <View style={styles.titleRow}>
              <Text
                style={[
                  styles.title,
                  { color: effectiveTheme.colors.textPrimary },
                ]}
                numberOfLines={1}
              >
                {title}
              </Text>
              <Text
                style={[
                  styles.time,
                  { color: effectiveTheme.colors.textSecondary },
                ]}
              >
                {formatTimeAgo(timestamp)}
              </Text>
            </View>
            {Boolean(body) && (
              <Text
                style={[
                  styles.body,
                  { color: effectiveTheme.colors.textSecondary },
                ]}
                numberOfLines={10}
              >
                {body}
              </Text>
            )}
          </View>

          {/* Dismiss button */}
          <TouchableOpacity
            onPress={dismiss}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.closeButton}
          >
            <FeeddoIcon
              name="close"
              size={16}
              color={`${effectiveTheme.colors.textSecondary}B3`}
            />
          </TouchableOpacity>
        </TouchableOpacity>
      </Animated.View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    position: 'absolute',
    top: Platform.OS === 'android' ? 16 : 0,
    left: 0,
    right: 0,
    zIndex: 99999,
  },
  container: {
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  innerTouchable: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 16,
  },
  iconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  time: {
    fontSize: 12,
    marginLeft: 8,
  },
  body: {
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  closeButton: {
    padding: 4,
  },
});
