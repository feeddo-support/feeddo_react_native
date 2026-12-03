import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Message } from '../../models/Message';
import { FeeddoTheme } from '../../theme/FeeddoTheme';
import { FeeddoIcon } from './FeeddoIcon';
import { AttachmentPreview } from './AttachmentPreview';

interface MessageBubbleProps {
  message: Message;
  theme: FeeddoTheme;
  taskCard?: React.ReactNode;
  ticketCard?: React.ReactNode;
  apiKey?: string;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  theme,
  taskCard,
  ticketCard,
  apiKey,
}) => {
  const isUser = message.role === 'user';
  const onPrimaryColor = theme.isDark ? '#000000' : '#FFFFFF';

  // Format time
  const formatTime = (timestamp: number): string => {
    const date = new Date(timestamp);
    const now = new Date();
    const isToday =
      date.getDate() === now.getDate() &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear();

    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const timeStr = `${hours}:${minutes}`;

    if (isToday) return timeStr;

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const isYesterday =
      date.getDate() === yesterday.getDate() &&
      date.getMonth() === yesterday.getMonth() &&
      date.getFullYear() === yesterday.getFullYear();

    if (isYesterday) return `Yesterday, ${timeStr}`;

    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 7) {
      const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      return `${weekdays[date.getDay()]}, ${timeStr}`;
    }

    return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}, ${timeStr}`;
  };

  // Parse markdown bold **text**
  const renderRichText = (text: string, baseColor: string) => {
    const parts = text.split('**');
    return (
      <Text style={[styles.messageText, { color: baseColor }]}>
        {parts.map((part, index) => {
          const isBold = index % 2 === 1;
          return (
            <Text key={index} style={isBold ? styles.boldText : undefined}>
              {part}
            </Text>
          );
        })}
      </Text>
    );
  };

  // Clean JSON blocks from content
  const cleanContent = (message.content || '')
    .replace(/```json\s*(\{[\s\S]*?\})\s*```/g, '')
    .trim();

  // Parse attachments
  let files: any[] = [];
  if (message.hasAttachments && message.attachments) {
    if (Array.isArray(message.attachments)) {
      files = message.attachments;
    } else if (typeof message.attachments === 'object' && Array.isArray(message.attachments.files)) {
      files = message.attachments.files;
    }
  }

  return (
    <View
      style={[
        styles.rowContainer,
        { justifyContent: isUser ? 'flex-end' : 'flex-start' },
      ]}
    >
      <View
        style={[
          styles.bubble,
          {
            backgroundColor: isUser ? theme.colors.primary : theme.colors.surface,
            borderColor: isUser ? 'transparent' : theme.colors.border,
            borderBottomLeftRadius: 16,
            borderBottomRightRadius: 16,
            borderTopLeftRadius: isUser ? 16 : 4,
            borderTopRightRadius: isUser ? 4 : 16,
          },
        ]}
      >
        {/* Assistant / Human Header */}
        {!isUser && (
          <View style={styles.assistantHeader}>
            <View
              style={[
                styles.botAvatar,
                {
                  backgroundColor:
                    message.role === 'human'
                      ? '#6366F1'
                      : `${theme.colors.primary}20`,
                },
              ]}
            >
              <FeeddoIcon
                name={message.role === 'human' ? 'code' : 'chat'}
                size={14}
                color={message.role === 'human' ? '#FFFFFF' : theme.colors.primary}
              />
            </View>
            <Text style={[styles.displayName, { color: theme.colors.textPrimary }]}>
              {message.displayName || 'Feeddo'}
            </Text>
          </View>
        )}

        {/* Message Text */}
        {cleanContent.length > 0 &&
          renderRichText(cleanContent, isUser ? onPrimaryColor : theme.colors.textPrimary)}

        {/* Attachments */}
        {files.length > 0 && (
          <View style={styles.attachmentsContainer}>
            {files.map((file, idx) =>
              file?.url ? (
                <AttachmentPreview
                  key={idx}
                  url={file.url}
                  contentType={file.contentType ?? file.mimeType}
                  fileName={file.fileName}
                  apiKey={apiKey}
                />
              ) : null
            )}
          </View>
        )}

        {/* Embedded Task or Ticket Cards */}
        {taskCard}
        {ticketCard}

        {/* Timestamp */}
        <Text
          style={[
            styles.timestamp,
            {
              color: isUser
                ? `${onPrimaryColor}90`
                : theme.colors.textSecondary,
              textAlign: isUser ? 'right' : 'left',
            },
          ]}
        >
          {formatTime(message.createdAt)}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  rowContainer: {
    flexDirection: 'row',
    marginVertical: 4,
    paddingHorizontal: 16,
  },
  bubble: {
    maxWidth: '85%',
    padding: 12,
    borderWidth: 1,
  },
  assistantHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  botAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  displayName: {
    fontSize: 13,
    fontWeight: '700',
  },
  messageText: {
    fontSize: 15,
    lineHeight: 21,
  },
  boldText: {
    fontWeight: '700',
  },
  attachmentsContainer: {
    marginTop: 6,
  },
  timestamp: {
    fontSize: 11,
    marginTop: 6,
  },
});
