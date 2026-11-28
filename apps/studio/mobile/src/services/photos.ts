import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { api, ApiError, putUpload } from '@/src/api/client';

/**
 * CRE-04: pick a photo and upload it with a presigned PUT. The picker returns a JPEG
 * (HEIC is converted on the device), and the server re-encodes it to at most 2048 px, which
 * also drops EXIF and GPS. Returns the asset to use as a reference or a first frame.
 */
export async function pickAndUpload(): Promise<{ assetId: string; url: string; w: number; h: number } | null> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: false,
    quality: 0.85,
    exif: false,
    // iOS: ask for a JPEG so HEIC photos are converted on the device.
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });
  if (res.canceled || !res.assets[0]) return null;
  const a = res.assets[0];
  const blob = await (await fetch(a.uri)).blob();
  if (blob.size > 30 * 1024 * 1024) throw new ApiError('bad_request', 'That photo is too large. Pick one under 30 MB.');
  const type = a.mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
  const up = await api.upload(type, blob.size);
  await putUpload(up.putUrl, Platform.OS === 'web' ? blob : await blob.arrayBuffer(), type);
  return api.completeUpload(up.assetId);
}
