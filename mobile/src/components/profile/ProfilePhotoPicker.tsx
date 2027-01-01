import React, { useState } from 'react';
import { ActivityIndicator, Linking, Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { CameraIcon } from 'react-native-heroicons/solid';
import { ActionSheet, Avatar, Text } from '../ui';
import { PhotoCropper } from './PhotoCropper';
import { useAuthStore } from '../../stores';
import { useTheme } from '../../theme';
import { spacing } from '../../tokens';
import { showAlert } from '../../utils/alert';
import { CropRect, preparePhoto } from '../../utils/photo';

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  // The phone's own crop screen. Web has none, so PhotoCropper does it there.
  allowsEditing: true,
  aspect: [1, 1],
  shape: 'oval',
};

interface ProfilePhotoPickerProps {
  onFeedback: (feedback: { msg: string; type: 'success' | 'error' }) => void;
}

/** The profile photo, with everything needed to add, change or remove it. */
export const ProfilePhotoPicker: React.FC<ProfilePhotoPickerProps> = ({ onFeedback }) => {
  const { theme } = useTheme();
  const { profile, savePhoto, removePhoto } = useAuthStore();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [photoToCrop, setPhotoToCrop] = useState<ImagePicker.ImagePickerAsset | null>(null);

  const hasPhoto = !!profile?.avatarPath;

  const upload = async (uri: string, crop?: CropRect) => {
    setIsBusy(true);
    try {
      const photo = await preparePhoto(uri, crop);
      setPreviewUri(photo.uri);
      await savePhoto(photo.base64);
      onFeedback({ msg: 'Photo updated', type: 'success' });
    } catch (error) {
      console.error('[ProfilePhotoPicker] Upload failed:', error);
      onFeedback({ msg: 'Could not save your photo. Check your connection and try again.', type: 'error' });
    } finally {
      setPreviewUri(null);
      setIsBusy(false);
    }
  };

  const pick = async (launch: (options: ImagePicker.ImagePickerOptions) => Promise<ImagePicker.ImagePickerResult>) => {
    let photo: ImagePicker.ImagePickerAsset | undefined;
    try {
      photo = (await launch(PICKER_OPTIONS)).assets?.[0];
      // Browsers report no size for a picture they can't open, such as HEIC in Chrome
      if (photo && !(photo.width > 0 && photo.height > 0)) throw new Error('Unreadable photo');
    } catch (error) {
      console.error('[ProfilePhotoPicker] Could not open photo:', error);
      onFeedback({ msg: 'That photo could not be opened. Try a JPEG or PNG.', type: 'error' });
      return;
    }
    if (!photo) return;
    if (Platform.OS === 'web') setPhotoToCrop(photo);
    else await upload(photo.uri);
  };

  const choosePhoto = () => pick(ImagePicker.launchImageLibraryAsync);

  const takePhoto = async () => {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (granted) {
      await pick(ImagePicker.launchCameraAsync);
      return;
    }
    showAlert('Camera Is Off', 'To take a photo, allow camera access in Settings.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Open Settings', onPress: () => void Linking.openSettings() },
    ]);
  };

  const remove = async () => {
    setIsBusy(true);
    try {
      await removePhoto();
      onFeedback({ msg: 'Photo removed', type: 'success' });
    } catch (error) {
      console.error('[ProfilePhotoPicker] Remove failed:', error);
      onFeedback({ msg: 'Could not remove your photo. Check your connection and try again.', type: 'error' });
    } finally {
      setIsBusy(false);
    }
  };

  const menuItems = [
    ...(Platform.OS === 'web' ? [] : [{ label: 'Take Photo', onPress: takePhoto }]),
    { label: 'Choose Photo', onPress: choosePhoto },
    ...(hasPhoto ? [{ label: 'Remove Photo', onPress: remove, destructive: true }] : []),
  ];

  const label = hasPhoto ? 'Change photo' : 'Add photo';

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.button}
        // With a single choice there is nothing to ask
        onPress={() => (menuItems.length > 1 ? setIsMenuOpen(true) : menuItems[0].onPress())}
        disabled={isBusy || !profile}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: isBusy || !profile, busy: isBusy }}
      >
        <View>
          <Avatar user={profile} size={96} previewUri={previewUri} />
          {isBusy ? (
            <View style={styles.busy}>
              <ActivityIndicator color="#FFFFFF" />
            </View>
          ) : (
            <View
              style={[
                styles.badge,
                { backgroundColor: theme.background.elevated, borderColor: theme.text.secondary },
              ]}
            >
              <CameraIcon size={18} color={theme.interactive.text} />
            </View>
          )}
        </View>
        <Text variant="bodySmall" style={styles.label}>
          {isBusy ? 'Saving' : label}
        </Text>
      </TouchableOpacity>

      <ActionSheet visible={isMenuOpen} onClose={() => setIsMenuOpen(false)} items={menuItems} />
      {photoToCrop && (
        <PhotoCropper
          photo={photoToCrop}
          onCancel={() => setPhotoToCrop(null)}
          onDone={(crop) => {
            setPhotoToCrop(null);
            void upload(photoToCrop.uri, crop);
          }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: spacing[6],
  },
  button: {
    alignItems: 'center',
    padding: spacing[2],
  },
  badge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  busy: {
    ...StyleSheet.absoluteFill,
    borderRadius: 48,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    marginTop: spacing[3],
    fontWeight: '600',
  },
});
