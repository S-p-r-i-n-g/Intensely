import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Text } from './Text';
import { useTheme } from '../../theme/ThemeContext';
import { User } from '../../types/api';

interface AvatarProps {
  user: Pick<User, 'firstName' | 'email' | 'avatarUrl' | 'avatarPath'> | null;
  size: number;
  /** Shown instead of the saved photo, for one that is still uploading */
  previewUri?: string | null;
}

/**
 * A round profile photo, or the person's initial when there is no photo or it
 * can't be loaded. Hidden from screen readers: label the control or the name next to it.
 */
export const Avatar: React.FC<AvatarProps> = ({ user, size, previewUri }) => {
  const { theme } = useTheme();
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const uri = previewUri ?? user?.avatarUrl;
  const initial = (user?.firstName?.trim() || user?.email || 'U').charAt(0).toUpperCase();

  return (
    <View
      style={[
        styles.container,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.interactive.selected },
      ]}
      aria-hidden
    >
      <Text
        style={{ fontSize: size * 0.42, lineHeight: size * 0.6, fontWeight: '700', color: theme.interactive.onSelected }}
        allowFontScaling={false}
      >
        {initial}
      </Text>
      {uri && uri !== failedUri && (
        <Image
          // The link changes when it is renewed; the path stays the same for the same photo
          source={{ uri, cacheKey: previewUri ? undefined : (user?.avatarPath ?? undefined) }}
          style={styles.photo}
          contentFit="cover"
          onError={() => setFailedUri(uri)}
          testID="avatar-photo"
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photo: {
    ...StyleSheet.absoluteFill,
  },
});

export default Avatar;
