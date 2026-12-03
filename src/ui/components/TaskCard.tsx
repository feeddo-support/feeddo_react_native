import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Task } from '../../models/Task';
import { FeeddoTheme } from '../../theme/FeeddoTheme';
import { FeeddoIcon } from './FeeddoIcon';

interface TaskCardProps {
  task: Task;
  onTap: () => void;
  onVote?: (voteType: 'up' | 'remove') => void;
  theme: FeeddoTheme;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  onTap,
  onVote,
  theme,
}) => {
  const isUpvoted = task.myVote === 'up';

  const formatCount = (count: number): string => {
    if (Math.abs(count) >= 1000) {
      return `${(count / 1000).toFixed(1)}k`;
    }
    return count.toString();
  };

  const getStatusColor = (status: string): string => {
    switch (status.toLowerCase()) {
      case 'completed':
      case 'done':
        return theme.colors.success;
      case 'in_progress':
      case 'progress':
        return theme.colors.primary;
      case 'closed':
        return theme.colors.textSecondary;
      default:
        return '#F59E0B'; // Open/Todo/Pending
    }
  };

  const formatStatus = (status: string): string => {
    return status
      .split('_')
      .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.substring(1) : ''))
      .join(' ');
  };

  const isBug = task.type === 'bug';
  const statusColor = getStatusColor(task.status);
  const previewDescription = (task.description || '')
    .replace(/\s*\n+\s*/g, ' ')
    .trim();

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onTap}
      style={[
        styles.cardContainer,
        {
          backgroundColor: theme.colors.cardBackground,
          borderColor: theme.colors.border,
        },
      ]}
    >
      <View style={styles.cardContent}>
        {/* Voting column */}
        <TouchableOpacity
          activeOpacity={0.7}
          disabled={!onVote}
          onPress={() => onVote?.(isUpvoted ? 'remove' : 'up')}
          style={[
            styles.voteColumn,
            {
              backgroundColor: theme.colors.background,
              borderColor: isUpvoted ? theme.colors.primary : theme.colors.border,
            },
          ]}
        >
          <FeeddoIcon
            name="arrow_up"
            size={18}
            color={isUpvoted ? theme.colors.primary : theme.colors.textSecondary}
          />
          <Text
            style={[
              styles.voteCount,
              {
                color: isUpvoted ? theme.colors.primary : theme.colors.cardText,
              },
            ]}
          >
            {formatCount(task.upvoteCount)}
          </Text>
        </TouchableOpacity>

        {/* Content column */}
        <View style={styles.detailsColumn}>
          {/* Header: Type + Status */}
          <View style={styles.headerRow}>
            {/* Type badge */}
            <View
              style={[
                styles.typeBadge,
                {
                  backgroundColor: isBug
                    ? 'rgba(239, 68, 68, 0.12)'
                    : 'rgba(245, 158, 11, 0.12)',
                },
              ]}
            >
              <FeeddoIcon
                name={isBug ? 'bug' : 'lightbulb'}
                size={12}
                color={isBug ? theme.colors.error : '#F59E0B'}
              />
              <Text
                style={[
                  styles.typeBadgeText,
                  { color: isBug ? theme.colors.error : '#D97706' },
                ]}
              >
                {isBug ? 'Bug Report' : 'Feature'}
              </Text>
            </View>

            {/* Status badge */}
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: `${statusColor}40`,
                },
              ]}
            >
              <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
              <Text style={[styles.statusText, { color: theme.colors.textSecondary }]}>
                {formatStatus(task.status)}
              </Text>
            </View>
          </View>

          {/* Title */}
          <Text style={[styles.title, { color: theme.colors.cardText }]}>
            {task.title}
          </Text>

          {/* Description */}
          {Boolean(previewDescription) && (
            <Text
              style={[styles.description, { color: theme.colors.textSecondary }]}
              numberOfLines={2}
              ellipsizeMode="tail"
            >
              {previewDescription}
            </Text>
          )}

          {/* Footer: Comments */}
          <View style={styles.footerRow}>
            <FeeddoIcon name="chat" size={13} color={theme.colors.textSecondary} />
            <Text style={[styles.commentCountText, { color: theme.colors.textSecondary }]}>
              {`${task.commentCount} comments`}
            </Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    borderRadius: 16,
    borderWidth: 1,
    marginVertical: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardContent: {
    flexDirection: 'row',
    padding: 16,
  },
  voteColumn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignSelf: 'flex-start',
    minWidth: 44,
  },
  voteCount: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  detailsColumn: {
    flex: 1,
    minWidth: 0,
    marginLeft: 14,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
    borderWidth: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 6,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 8,
    lineHeight: 20,
  },
  description: {
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  commentCountText: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 6,
  },
});
