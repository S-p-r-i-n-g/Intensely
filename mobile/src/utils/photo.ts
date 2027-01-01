import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** Sharp at the largest size the app shows (96pt on a 3x screen), and about 50 KB */
const PHOTO_SIZE = 512;

export interface CropRect {
  originX: number;
  originY: number;
  width: number;
  height: number;
}

/** Scale at which the short side of the photo exactly fills the crop frame. */
const fillScale = (width: number, height: number, frame: number): number => frame / Math.min(width, height);

/** Keeps the photo covering the whole frame. Offsets are from the centered position. */
export const clampOffset = (
  offset: { x: number; y: number },
  photo: { width: number; height: number },
  frame: number,
  zoom: number
): { x: number; y: number } => {
  const scale = fillScale(photo.width, photo.height, frame) * zoom;
  const limit = (value: number, side: number) => {
    const max = (side * scale - frame) / 2;
    return Math.min(max, Math.max(-max, value));
  };
  return { x: limit(offset.x, photo.width), y: limit(offset.y, photo.height) };
};

/** The part of the photo that is inside the frame, in photo pixels. */
export const getCropRect = (
  offset: { x: number; y: number },
  photo: { width: number; height: number },
  frame: number,
  zoom: number
): CropRect => {
  const scale = fillScale(photo.width, photo.height, frame) * zoom;
  const side = Math.floor(frame / scale);
  const origin = (value: number, length: number) =>
    Math.max(0, Math.min(length - side, Math.round((length - side) / 2 - value / scale)));
  return {
    originX: origin(offset.x, photo.width),
    originY: origin(offset.y, photo.height),
    width: side,
    height: side,
  };
};

/**
 * Crops a photo to a square and shrinks it. Without `crop` it takes the middle.
 * Encoding it again also drops hidden details such as where it was taken.
 */
export const preparePhoto = async (uri: string, crop?: CropRect): Promise<{ uri: string; base64: string }> => {
  let area = crop;
  if (!area) {
    const original = await ImageManipulator.manipulate(uri).renderAsync();
    area = getCropRect({ x: 0, y: 0 }, original, PHOTO_SIZE, 1);
    original.release();
  }

  const size = Math.min(PHOTO_SIZE, area.width);
  const image = await ImageManipulator.manipulate(uri)
    .crop(area)
    .resize({ width: size, height: size })
    .renderAsync();
  const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
  image.release();
  if (!result.base64) throw new Error('Could not read the photo');
  return { uri: result.uri, base64: result.base64 };
};
