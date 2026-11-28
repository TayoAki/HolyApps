import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import { config } from '@/src/config';
import { pickAndUpload } from '@/src/services/photos';
import { refreshMe } from '@/src/store/session';
import { useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Button, Icon, type IconName, Row, Text, toast } from '@/src/ui';

const RULES: [IconName, string][] = [
  ['person', 'Your photos, or ones you have permission to use'],
  ['shield', 'No one under 18'],
  ['eraser', 'No nudity'],
  ['checkCircle', 'Real people only with their consent'],
];

/** SAFE-01: the rules, once, before the first photo. Stored with a version and a time. */
export default function PhotoRules() {
  const { colors } = useTheme();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [busy, setBusy] = useState(false);

  const agree = async () => {
    setBusy(true);
    try {
      await api.consent(config.photoRulesVersion);
      await refreshMe();
      if (router.canGoBack()) router.back();
      if (next === 'animate' || next === 'reference') {
        const photo = await pickAndUpload();
        if (photo) {
          const s = useSettings.getState();
          if (next === 'animate') s.setDraft({ mode: 'animate', source: { assetId: photo.assetId, url: photo.url, role: 'start' }, aspect: photo.w > photo.h ? '16:9' : '9:16' });
          else s.setDraft({ references: [...s.draft.references, { assetId: photo.assetId, url: photo.url, role: 'style' as const }].slice(0, 4) });
        }
      }
    } catch (e) {
      toast(friendlyError(e));
    }
    setBusy(false);
  };

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flex: 1, padding: space.xl, gap: space.lg }}>
        <Text variant="display">Before you add photos</Text>
        <View style={{ gap: space.md }}>
          {RULES.map(([icon, text]) => (
            <Row key={text} gap={space.md}>
              <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={icon} size={16} />
              </View>
              <Text style={{ flex: 1 }}>{text}</Text>
            </Row>
          ))}
        </View>
        <Text variant="caption">We check every request before charging. Photos of real people go to a model that accepts them, at the same price. See “What we don't make” in Me, Help.</Text>
      </View>
      <View style={{ paddingHorizontal: space.xl, gap: space.sm }}>
        <Button title="I agree" onPress={agree} loading={busy} variant="ink" testID="agree" />
        <Button title="Not now" variant="ghost" onPress={() => router.back()} />
      </View>
    </SafeAreaView>
  );
}
