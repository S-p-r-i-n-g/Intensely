import React, { useMemo, useRef, useState } from 'react';
import { Modal, PanResponder, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { MagnifyingGlassMinusIcon, MagnifyingGlassPlusIcon } from 'react-native-heroicons/outline';
import { Button, IconButton, Text } from '../ui';
import { useTheme } from '../../theme';
import { borderRadius, spacing } from '../../tokens';
import { clampOffset, CropRect, getCropRect } from '../../utils/photo';

const FRAME = 264;
const MAX_ZOOM = 4;
const ZOOM_STEP = 1.25;

interface PhotoCropperProps {
  photo: { uri: string; width: number; height: number };
  onCancel: () => void;
  onDone: (crop: CropRect) => void;
}

/** Choose which part of a photo to use. Only for web: iOS and Android have their own. */
export const PhotoCropper: React.FC<PhotoCropperProps> = ({ photo, onCancel, onDone }) => {
  const { theme } = useTheme();
  const [{ zoom, offset }, setView] = useState({ zoom: 1, offset: { x: 0, y: 0 } });
  const lastMove = useRef({ x: 0, y: 0 });

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          lastMove.current = { x: 0, y: 0 };
        },
        onPanResponderMove: (_event, { dx, dy }) => {
          const step = { x: dx - lastMove.current.x, y: dy - lastMove.current.y };
          lastMove.current = { x: dx, y: dy };
          setView((view) => ({
            ...view,
            offset: clampOffset({ x: view.offset.x + step.x, y: view.offset.y + step.y }, photo, FRAME, view.zoom),
          }));
        },
      }),
    [photo]
  );

  const changeZoom = (factor: number) =>
    setView((view) => {
      const next = Math.min(MAX_ZOOM, Math.max(1, view.zoom * factor));
      const ratio = next / view.zoom;
      return {
        zoom: next,
        offset: clampOffset({ x: view.offset.x * ratio, y: view.offset.y * ratio }, photo, FRAME, next),
      };
    });

  const scale = (FRAME / Math.min(photo.width, photo.height)) * zoom;
  const width = photo.width * scale;
  const height = photo.height * scale;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: theme.background.elevated }]}>
          <Text variant="h3">Position your photo</Text>
          <Text variant="bodySmall" color="secondary" style={styles.hint}>
            Drag to move it
          </Text>

          <View style={styles.frame} {...panResponder.panHandlers} testID="photo-cropper">
            <Image
              source={{ uri: photo.uri }}
              style={{
                position: 'absolute',
                width,
                height,
                left: (FRAME - width) / 2 + offset.x,
                top: (FRAME - height) / 2 + offset.y,
              }}
              contentFit="fill"
              pointerEvents="none"
            />
            {/* Its thick border darkens everything outside the circle */}
            <View style={styles.ring} />
          </View>

          <View style={styles.zoom}>
            <IconButton icon={MagnifyingGlassMinusIcon} onPress={() => changeZoom(1 / ZOOM_STEP)} accessibilityLabel="Zoom out" />
            <IconButton icon={MagnifyingGlassPlusIcon} onPress={() => changeZoom(ZOOM_STEP)} accessibilityLabel="Zoom in" />
          </View>

          <View style={styles.buttons}>
            <Button variant="secondary" onPress={onCancel} style={styles.button}>
              Cancel
            </Button>
            <Button onPress={() => onDone(getCropRect(offset, photo, FRAME, zoom))} style={styles.button}>
              Use Photo
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: FRAME + spacing[6] * 2,
    borderRadius: borderRadius.lg,
    padding: spacing[6],
    alignItems: 'center',
  },
  hint: {
    marginTop: spacing[1],
    marginBottom: spacing[4],
  },
  frame: {
    width: FRAME,
    height: FRAME,
    overflow: 'hidden',
    borderRadius: borderRadius.sm,
    cursor: 'pointer',
    userSelect: 'none', // or dragging highlights the photo
  },
  ring: {
    position: 'absolute',
    top: -FRAME / 2,
    left: -FRAME / 2,
    width: FRAME * 2,
    height: FRAME * 2,
    borderRadius: FRAME,
    borderWidth: FRAME / 2,
    borderColor: 'rgba(0, 0, 0, 0.6)',
  },
  zoom: {
    flexDirection: 'row',
    gap: spacing[5],
    marginVertical: spacing[3],
  },
  buttons: {
    flexDirection: 'row',
    gap: spacing[3],
    width: '100%',
  },
  button: {
    flex: 1,
    paddingHorizontal: spacing[2],
  },
});
