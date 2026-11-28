import * as DocumentPicker from 'expo-document-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { t } from '@/src/i18n';
import { kindOf, useComposer } from '@/src/store/composer';
import { toast } from '@/src/ui';

/** ASK-02: camera, photos and files into composer chips. HEIC photos become JPEG on the device. */
async function toJpegIfHeic(uri: string, name: string, mime: string): Promise<{ uri: string; name: string; mime: string }> {
  if (Platform.OS === 'web' || !/heic|heif/i.test(mime + name)) return { uri, name, mime };
  const out = await ImageManipulator.manipulateAsync(uri, [], { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG });
  return { uri: out.uri, name: name.replace(/\.(heic|heif)$/i, '.jpg') || 'photo.jpg', mime: 'image/jpeg' };
}

function add(f: { uri: string; name: string; mime: string; size: number | null }) {
  try {
    useComposer.getState().addFile({ ...f, kind: kindOf(f.name, f.mime) });
  } catch (e) {
    toast((e as Error).message);
  }
}

export async function pickPhotos() {
  if (Platform.OS !== 'web') {
    const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!p.granted && p.accessPrivileges !== 'limited') return toast(t('attach.photosDenied'));
  }
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 10, quality: 0.85 });
  if (r.canceled) return;
  for (const a of r.assets) {
    const name = a.fileName ?? `photo-${Date.now()}.jpg`;
    add({ ...(await toJpegIfHeic(a.uri, name, a.mimeType ?? 'image/jpeg')), size: a.fileSize ?? null });
  }
}

export async function takePhoto() {
  if (Platform.OS !== 'web') {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) return toast(t('attach.cameraDenied'));
  }
  const r = await ImagePicker.launchCameraAsync({ quality: 0.85 });
  if (r.canceled) return;
  for (const a of r.assets) add({ ...(await toJpegIfHeic(a.uri, a.fileName ?? `scan-${Date.now()}.jpg`, a.mimeType ?? 'image/jpeg')), size: a.fileSize ?? null });
}

export async function pickFiles() {
  const r = await DocumentPicker.getDocumentAsync({
    multiple: true,
    copyToCacheDirectory: true,
    type: ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'text/csv', 'text/plain', 'text/markdown', 'image/*', '*/*'],
  });
  if (r.canceled) return;
  for (const a of r.assets) add({ uri: a.uri, name: a.name, mime: a.mimeType ?? 'application/octet-stream', size: a.size ?? null });
}
