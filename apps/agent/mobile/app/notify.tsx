import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useT } from '@/src/i18n';
import { requestAndRegister } from '@/src/services/notifications';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Icon, Row, Text } from '@/src/ui';

/** ACT-05: shown at the first Start, with what the notifications will say, and a soft no. */
export default function NotifyPriming() {
  const { colors } = useTheme();
  const { t } = useT();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const set = useSettings((s) => s.set);
  const [busy, setBusy] = useState(false);
  const go = () => {
    set({ notifyPrimed: true });
    if (next) router.replace({ pathname: '/task/[id]', params: { id: next } });
    else router.back();
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <View style={{ flex: 1, paddingHorizontal: space.xl, justifyContent: 'center', gap: space.xl, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
        <View style={[styles.bell, { backgroundColor: colors.accentSoft }]}>
          <Icon name="bell" size={30} color={colors.accent} />
        </View>
        <Text variant="title">{t('notify.title')}</Text>
        <Text muted>{t('notify.body')}</Text>
        <View style={{ gap: space.sm }}>
          <Sample title={t('notify.sample1Title')} body={t('notify.sample1Body')} icon="checkCircle" />
          <Sample title={t('notify.sample2Title')} body={t('notify.sample2Body')} icon="question" />
        </View>
        {Platform.OS === 'web' ? <Text variant="caption">{t('notify.web')}</Text> : null}
      </View>
      <View style={{ paddingHorizontal: space.xl, gap: space.sm, paddingBottom: space.sm, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
        <Button
          title={t('notify.turnOn')}
          icon="bell"
          loading={busy}
          onPress={async () => {
            setBusy(true);
            await requestAndRegister().catch(() => false);
            setBusy(false);
            go();
          }}
        />
        <Button title={t('common.notNow')} variant="ghost" onPress={go} />
      </View>
    </SafeAreaView>
  );
}

function Sample({ title, body, icon }: { title: string; body: string; icon: 'checkCircle' | 'question' }) {
  const { colors } = useTheme();
  return (
    <Row style={[styles.sample, { backgroundColor: colors.surface, borderColor: colors.line }]} gap={space.md}>
      <View style={[styles.appIcon, { backgroundColor: colors.ink }]}>
        <Icon name={icon} size={16} color={colors.bg} />
      </View>
      <View style={{ flex: 1 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="captionStrong">Offload</Text>
          <Text variant="caption">now</Text>
        </Row>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="caption" numberOfLines={2}>
          {body}
        </Text>
      </View>
    </Row>
  );
}

const styles = StyleSheet.create({
  bell: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  sample: { padding: space.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, alignItems: 'flex-start' },
  appIcon: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});
