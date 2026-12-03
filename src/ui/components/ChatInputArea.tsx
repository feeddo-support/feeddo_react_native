import React from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { FeeddoTheme } from '../../theme/FeeddoTheme';
import { FeeddoIcon } from './FeeddoIcon';

interface ChatInputAreaProps {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  onAttachment?: () => void;
  isSending?: boolean;
  allowEmptySend?: boolean;
  autoFocus?: boolean;
  hintText?: string;
  theme?: FeeddoTheme;
}

export const ChatInputArea: React.FC<ChatInputAreaProps> = ({
  value,
  onChangeText,
  onSend,
  onAttachment,
  isSending = false,
  allowEmptySend = false,
  autoFocus = false,
  hintText = 'Type a message...',
  theme,
}) => {
  const effectiveTheme = theme ?? FeeddoTheme.light();
  const canSend = !isSending && (allowEmptySend || value.trim().length > 0);

  return (
    <View
      style={[
        styles.outerContainer,
        {
          backgroundColor: effectiveTheme.colors.surface,
          borderTopColor: effectiveTheme.colors.border,
        },
      ]}
    >
      {/* Input capsule */}
      <View
        style={[
          styles.inputCapsule,
          {
            backgroundColor: effectiveTheme.colors.background,
            borderColor: effectiveTheme.colors.border,
          },
        ]}
      >
        {onAttachment && (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={onAttachment}
            disabled={isSending}
            style={styles.attachmentButton}
          >
            <FeeddoIcon name="attach" size={18} color={effectiveTheme.colors.iconColor} />
          </TouchableOpacity>
        )}

        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={hintText}
          placeholderTextColor={effectiveTheme.colors.textSecondary}
          autoFocus={autoFocus}
          style={[
            styles.textInput,
            {
              color: effectiveTheme.colors.textPrimary,
              paddingLeft: onAttachment ? 0 : 14,
            },
          ]}
          multiline
          maxLength={2000}
        />
      </View>

      {/* Send button circle */}
      <TouchableOpacity
        activeOpacity={0.8}
        disabled={!canSend}
        onPress={onSend}
        style={[
          styles.sendButton,
          {
            backgroundColor: effectiveTheme.colors.primary,
            opacity: canSend || isSending ? 1 : 0.5,
          },
        ]}
      >
        {isSending ? (
          <ActivityIndicator
            size="small"
            color={effectiveTheme.colors.surface}
          />
        ) : (
          <FeeddoIcon
            name="arrow_up"
            size={16}
            color={effectiveTheme.colors.surface}
          />
        )}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
  },
  inputCapsule: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    paddingVertical: Platform.OS === 'ios' ? 8 : 4,
    paddingRight: 10,
    minHeight: 44,
  },
  attachmentButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    maxHeight: 120,
    paddingVertical: 4,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
});
