import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useQuery } from '@/src/db/client';
import { getPocketCard } from '@/src/db/repo';
import { useT } from '@/src/i18n';
import { playPhrase } from '@/src/talk/audio';
import { space, useTheme } from '@/src/theme';
import { Button, IconButton, Row, Screen, Text } from '@/src/ui';

/** SCEN-07 Show: one line in very large type, to show the other person if speaking fails. */
export default function ShowLine() {
  const { colors } = useTheme();
  const t = useT();
  const { id, line } = useLocalSearchParams<{ id: string; line?: string }>();
  const { data: card } = useQuery((db) => getPocketCard(db, id), [id], ['cards']);
  const [i, setI] = useState(Number(line ?? 0));
  const l = card?.lines[i];
  return (
    <Screen edges={['top', 'bottom']} scroll={false} background={colors.surface}>
      <Row style={{ justifyContent: 'space-between', marginTop: space.sm }}>
        <IconButton name="close" label={t('common.close')} onPress={() => router.back()} />
        <Text variant="caption">{card ? `${i + 1} / ${card.lines.length}` : ''}</Text>
        <View style={{ width: 40 }} />
      </Row>
      <Pressable style={{ flex: 1, justifyContent: 'center', gap: space.xl }} onPress={() => card && setI((i + 1) % card.lines.length)}>
        <Text style={{ fontSize: 44, lineHeight: 54, fontWeight: '700', color: colors.ink }} adjustsFontSizeToFit numberOfLines={6}>
          {l?.en}
        </Text>
        {l?.native ? <Text style={{ fontSize: 20, color: colors.muted }}>{l.native}</Text> : null}
        <Text variant="caption">{t('pocket.showHint')}</Text>
      </Pressable>
      {l ? <Button title={t('common.play')} icon="speaker" onPress={() => playPhrase(l.en)} style={{ marginBottom: space.lg }} /> : null}
    </Screen>
  );
}
