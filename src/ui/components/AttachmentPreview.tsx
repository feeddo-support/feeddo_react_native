import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { FeeddoIcon } from './FeeddoIcon';
import { FeeddoConfig } from '../../config/FeeddoConfig';
import { MediaHelper } from '../../utils/MediaHelper';

interface AttachmentPreviewProps {
  url: string;
  contentType?: string;
  fileName?: string;
  apiKey?: string;
}

export const AttachmentPreview: React.FC<AttachmentPreviewProps> = ({
  url,
  contentType,
  fileName,
  apiKey,
}) => {
  const [hasError, setHasError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  if (!url) return null;

  const resolvedUrl = url.startsWith('http') || url.startsWith('file://')
    ? url
    : `${FeeddoConfig.apiUrl.replace('/api', '')}${url}`;

  const isImage = Boolean(
    contentType?.startsWith('image/') ||
      /\.(jpg|jpeg|png|gif|webp|heic|heif)$/i.test(fileName || url)
  );

  const isVideo = Boolean(
    contentType?.startsWith('video/') ||
      /\.(mp4|mov|avi|webm)$/i.test(fileName || url)
  );

  const handleOpen = () => {
    if (isVideo) {
      MediaHelper.openVideoPlayer(resolvedUrl, apiKey).catch(() => {});
      return;
    }
    Linking.openURL(resolvedUrl).catch(() => {});
  };

  if (isImage) {
    if (hasError) {
      return (
        <View style={styles.errorBox}>
          <FeeddoIcon name="error" size={20} color="#EF4444" />
          <Text style={styles.errorText} numberOfLines={2}>
            {fileName || 'Error loading file'}
          </Text>
        </View>
      );
    }

    return (
      <TouchableOpacity activeOpacity={0.85} onPress={handleOpen} style={styles.imageWrapper}>
        <Image
          source={{
            uri: resolvedUrl,
            headers: apiKey ? { 'x-api-key': apiKey } : undefined,
          }}
          style={styles.image}
          resizeMode="cover"
          onLoadEnd={() => setIsLoading(false)}
          onError={() => {
            setIsLoading(false);
            setHasError(true);
          }}
        />
        {isLoading && (
          <View style={styles.imageLoadingOverlay}>
            <ActivityIndicator size="small" color="#FFFFFF" />
          </View>
        )}
      </TouchableOpacity>
    );
  }

  if (isVideo) {
    return (
      <TouchableOpacity activeOpacity={0.85} onPress={handleOpen} style={styles.videoCard}>
        <View style={styles.playCircle}>
          <FeeddoIcon name="play" size={22} color="#FFFFFF" />
        </View>
        <Text style={styles.videoLabel} numberOfLines={1} ellipsizeMode="middle">
          {fileName || 'Play Video'}
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity activeOpacity={0.85} onPress={handleOpen} style={styles.fileCard}>
      <FeeddoIcon name="attach" size={18} color="#6B7280" />
      <Text style={styles.fileName} numberOfLines={1} ellipsizeMode="middle">
        {fileName || 'Attachment'}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  imageWrapper: {
    width: 200,
    height: 200,
    borderRadius: 8,
    overflow: 'hidden',
    marginTop: 6,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    position: 'relative',
  },
  image: {
    width: 200,
    height: 200,
    borderRadius: 8,
  },
  imageLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoCard: {
    width: 200,
    height: 150,
    borderRadius: 8,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    marginTop: 6,
  },
  playCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  videoLabel: {
    fontSize: 12,
    color: '#E5E7EB',
    fontWeight: '600',
  },
  errorBox: {
    width: 200,
    height: 200,
    borderRadius: 8,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    marginTop: 6,
  },
  errorText: {
    fontSize: 12,
    color: '#374151',
    marginTop: 8,
    textAlign: 'center',
  },
  fileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(128,128,128,0.12)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 6,
    maxWidth: 240,
  },
  fileName: {
    fontSize: 13,
    color: '#9CA3AF',
    marginLeft: 8,
    flexShrink: 1,
  },
});
