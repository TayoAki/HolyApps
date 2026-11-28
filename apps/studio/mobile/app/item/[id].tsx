import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import type { LibraryDetail } from '@/src/api/contract';
import { confirm } from '@/src/components/Sheets';
import { fmtDateTime, plural, TIER_LABEL } from '@/src/lib/format';
import { useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Button, Card, Divider, Row, Text, toast, TopBar } from '@/src/ui';

/** LIB-02: the prompt (Copy, Reuse), the exact prompt sent, settings, model, date, cost and refund. */
export default function ItemDetails() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [d, setD] = useState<LibraryDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.libraryItem(id).then(setD).catch((e) => setError(friendlyError(e)));
  }, [id]);

  if (!d) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}><TopBar title="Details" />{error ? <Text muted center>{error}</Text> : <ActivityIndicator />}</SafeAreaView>;

  const rows: [string, string][] = [
    ['Made', fmtDateTime(d.createdAt)],
    ...(d.tier ? ([['Quality', TIER_LABEL[d.tier]]] as [string, string][]) : []),
    ...(d.durationS ? ([['Length', `${d.durationS} s`]] as [string, string][]) : []),
    ['Shape', d.aspect],
    ...(d.modelName ? ([['Model', d.modelName]] as [string, string][]) : []),
    ['Cost', d.cost.seconds ? plural(d.cost.seconds, 'second') : plural(d.cost.previews, 'preview')],
  ];

  const reuse = () => {
    useSettings.getState().setDraft({
      prompt: d.prompt,
      mode: d.kind === 'poster' ? 'poster' : d.kind === 'image' ? 'image' : 'video',
      aspect: d.aspect,
      source: undefined,
      ...(d.tier ? { tier: d.tier } : {}),
      ...(d.durationS && [4, 6, 8, 10].includes(d.durationS) ? { durationS: d.durationS as 4 } : {}),
      references: d.referenceAssetId && d.thumbUrl ? [{ assetId: d.referenceAssetId, url: d.thumbUrl, role: 'subject' }] : [],
    });
    router.navigate('/');
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar title="Details" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge, gap: space.lg }}>
        <Card>
          <Text variant="label">Prompt</Text>
          <Text selectable>{d.prompt}</Text>
          <Row gap={space.sm}>
            <Button title="Copy" size="md" variant="secondary" icon="copy" style={{ flex: 1 }} onPress={async () => { await Clipboard.setStringAsync(d.prompt); toast('Prompt copied'); }} />
            <Button title="Reuse" size="md" variant="ink" icon="reroll" style={{ flex: 1 }} onPress={reuse} />
          </Row>
        </Card>
        {d.promptSent && d.promptSent !== d.prompt ? (
          <Card>
            <Text variant="label">Exact prompt we sent</Text>
            <Text variant="caption" color={colors.ink} selectable>
              {d.promptSent}
            </Text>
          </Card>
        ) : null}
        <Card>
          {rows.map(([k, v], i) => (
            <View key={k} style={{ gap: space.sm }}>
              {i > 0 ? <Divider /> : null}
              <Row style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
                <Text muted>{k}</Text>
                <Text variant="bodyStrong">{v}</Text>
              </Row>
            </View>
          ))}
          {d.refund ? (
            <Text color={colors.free} variant="bodyStrong">
              Refunded {d.refund.seconds} s · {d.refund.reason.replace(/\.$/, '')}
            </Text>
          ) : null}
        </Card>
        <Button
          title="Delete"
          variant="ghost"
          onPress={() =>
            confirm({ title: 'Delete this?', message: 'It stays in Recently deleted for 30 days.', confirmLabel: 'Delete', onConfirm: async () => { await api.deleteItem(d.id); toast('Moved to Recently deleted'); router.back(); } })
          }
        />
      </ScrollView>
    </SafeAreaView>
  );
}
