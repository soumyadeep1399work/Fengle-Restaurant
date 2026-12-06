import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

// Menu photos are shown small in the customer app, so keep uploads light
// (backend contract: ~800px wide JPEG, well under 200 KB).
const MAX_WIDTH = 800;
const JPEG_QUALITY = 0.7;

export type PhotoSource = 'camera' | 'library';

/**
 * Lets the user take or choose a square photo and returns a resized JPEG's
 * local URI, or null if they cancelled. Throws an Error with a readable
 * message if camera permission is refused.
 */
export async function pickPhoto(source: PhotoSource): Promise<string | null> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  };

  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Camera access is off. Allow it in your phone settings to take a photo.');
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    // The Android photo picker needs no permission.
    result = await ImagePicker.launchImageLibraryAsync(options);
  }
  if (result.canceled || !result.assets?.length) return null;

  const asset = result.assets[0];
  const context = ImageManipulator.manipulate(asset.uri);
  if (asset.width > MAX_WIDTH) context.resize({ width: MAX_WIDTH });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY });
  return saved.uri;
}

const SELFIE_MAX_WIDTH = 900;
const SELFIE_JPEG_QUALITY = 0.75;

/**
 * Camera only — no gallery option, unlike `pickPhoto`. This is the owner's
 * identity-verification photo for the in-app agreement, so it must be taken
 * live, not chosen from an existing file. `cameraType: front` only sets the
 * camera the shutter opens on — most camera UIs let the person flip to the
 * back camera, so this is a nudge, not a hard guarantee; the real check is a
 * human (admin) reviewing the photo later. Returns a resized JPEG's local
 * URI, or null if the person backed out of the camera.
 */
export async function takeSelfie(onCaptured?: () => void): Promise<string | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new Error('Camera access is off. Allow it in your phone settings to take the verification photo.');

  // No crop step (`allowsEditing`) and a modest capture quality: the crop screen is a second full-screen activity that is slow
  // to open on mid-range phones and is where the app felt stuck. The photo is resized to 900px below anyway.
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    cameraType: ImagePicker.CameraType.front,
    quality: 0.6,
    exif: false,
  });
  if (result.canceled || !result.assets?.length) return null;
  onCaptured?.(); // the camera is closed; resizing below takes a moment, so let the screen show it

  const asset = result.assets[0];
  const context = ImageManipulator.manipulate(asset.uri);
  if (asset.width > SELFIE_MAX_WIDTH) context.resize({ width: SELFIE_MAX_WIDTH });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: SELFIE_JPEG_QUALITY });
  return saved.uri;
}

const ATTACHMENT_MAX_WIDTH = 1280;
const ATTACHMENT_JPEG_QUALITY = 0.7;

/**
 * Screenshots / photos for a support complaint, chosen from the gallery. No crop (a screenshot must arrive whole) and a
 * resize to 1280px so each stays well under the server's size limit. Returns the local JPEG URIs (empty if cancelled).
 */
export async function pickAttachments(limit: number): Promise<string[]> {
  if (limit <= 0) return [];
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    quality: 1,
    exif: false,
  });
  if (result.canceled || !result.assets?.length) return [];

  const out: string[] = [];
  for (const asset of result.assets.slice(0, limit)) {
    const context = ImageManipulator.manipulate(asset.uri);
    if (asset.width > ATTACHMENT_MAX_WIDTH) context.resize({ width: ATTACHMENT_MAX_WIDTH });
    const image = await context.renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: ATTACHMENT_JPEG_QUALITY });
    out.push(saved.uri);
  }
  return out;
}
