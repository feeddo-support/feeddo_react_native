import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Feeddo } from '../Feeddo';
import { FeeddoIcon } from './components/FeeddoIcon';
import { FeeddoTheme } from '../theme/FeeddoTheme';

interface FeeddoFeedbackCardProps {
  theme?: FeeddoTheme;
  title?: string;
  subtitle?: string;
  description?: string;
  onCommunityBoardPress?: () => void;
  onBoardPress?: () => void;
  onSupportPress?: () => void;
  onChatPress?: () => void;
}

export const FeeddoFeedbackCard: React.FC<FeeddoFeedbackCardProps> = ({
  theme: customTheme,
  title = 'Have feedback or ideas?',
  subtitle,
  description,
  onCommunityBoardPress,
  onBoardPress,
  onSupportPress,
  onChatPress,
}) => {
  const theme = customTheme ?? FeeddoTheme.light();
  const isDark = theme.isDark;
  const resolvedSubtitle =
    subtitle ??
    description ??
    'Help us improve the app by reporting bugs or requesting new features.';

  const handleOpenCommunity = () => {
    const cb = onCommunityBoardPress ?? onBoardPress;
    if (cb) {
      cb();
    } else {
      Feeddo.showCommunityBoard({ theme });
    }
  };

  const handleOpenSupport = () => {
    const cb = onSupportPress ?? onChatPress;
    if (cb) {
      cb();
    } else {
      Feeddo.show({ theme });
    }
  };

  return (
    <View
      style={[
        styles.cardContainer,
        {
          backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
          borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)',
          shadowColor: '#000',
          shadowOpacity: isDark ? 0.3 : 0.04,
        },
      ]}
    >
      {/* Header Area */}
      <View style={styles.headerRow}>
        <View
          style={[
            styles.badgeIconBox,
            { backgroundColor: `${theme.colors.primary}1F` },
          ]}
        >
          <FeeddoIcon name="lightbulb" size={24} color={theme.colors.primary} />
        </View>

        <View style={styles.headerTextContainer}>
          <Text
            style={[
              styles.headerTitle,
              { color: theme.colors.textPrimary },
            ]}
          >
            {title}
          </Text>
          <Text
            style={[
              styles.headerSubtitle,
              { color: `${theme.colors.textSecondary}` },
            ]}
          >
            {resolvedSubtitle}
          </Text>
        </View>
      </View>

      <View style={styles.actionsContainer}>
        {/* Option 1: Feature Requests & Bug Reporting */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleOpenCommunity}
          style={[
            styles.actionTile,
            {
              backgroundColor: isDark
                ? 'rgba(255, 255, 255, 0.04)'
                : '#F7F7F8',
              borderColor: isDark
                ? 'rgba(255, 255, 255, 0.04)'
                : 'rgba(0, 0, 0, 0.03)',
            },
          ]}
        >
          <FeeddoIcon name="add_comment" size={22} color={theme.colors.primary} />
          <View style={styles.tileTextContainer}>
            <Text
              style={[
                styles.tileTitle,
                { color: theme.colors.textPrimary },
              ]}
            >
              Request a Feature or Report a Bug
            </Text>
            <Text
              style={[
                styles.tileSubtitle,
                { color: `${theme.colors.textSecondary}` },
              ]}
            >
              Suggest ideas, vote on requests, and report issues
            </Text>
          </View>
          <FeeddoIcon
            name="chevron_right"
            size={20}
            color={`${theme.colors.textSecondary}66`}
          />
        </TouchableOpacity>

        {/* Option 2: Live AI Customer Support */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleOpenSupport}
          style={[
            styles.actionTile,
            {
              backgroundColor: isDark
                ? 'rgba(255, 255, 255, 0.04)'
                : '#F7F7F8',
              borderColor: isDark
                ? 'rgba(255, 255, 255, 0.04)'
                : 'rgba(0, 0, 0, 0.03)',
              marginTop: 10,
            },
          ]}
        >
          <FeeddoIcon name="chat" size={22} color={theme.colors.primary} />
          <View style={styles.tileTextContainer}>
            <Text
              style={[
                styles.tileTitle,
                { color: theme.colors.textPrimary },
              ]}
            >
              Chat with Support
            </Text>
            <Text
              style={[
                styles.tileSubtitle,
                { color: `${theme.colors.textSecondary}` },
              ]}
            >
              Get instant answers and guidance anytime
            </Text>
          </View>
          <FeeddoIcon
            name="chevron_right"
            size={20}
            color={`${theme.colors.textSecondary}66`}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    marginVertical: 12,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 16,
    elevation: 3,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  badgeIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextContainer: {
    flex: 1,
    marginLeft: 14,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  headerSubtitle: {
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  actionsContainer: {
    marginTop: 18,
  },
  actionTile: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  tileTextContainer: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  tileTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  tileSubtitle: {
    fontSize: 11.5,
    marginTop: 2,
  },
});
