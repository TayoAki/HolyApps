import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { PlayButton, SourceTag } from '@/src/components/common';
import { prompt, showActions } from '@/src/components/Sheets';
import { useQuery } from '@/src/db/client';
import { deletePhrase, listPhrases, listPocketCards, restorePhrase, updatePhraseNative, type Phrase } from '@/src/db/repo';
import { useT } from '@/src/i18n';
import { requirePro } from '@/src/lib/gates';
import { formatDate } from '@/src/lib/util';
import { useEntitlement } from '@/src/services/purchases';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, EmptyState, Icon, Row, Screen, Section, Segmented, Text, toast } from '@/src/ui';

/**
 * PRAC-01 Saved phrases: English in bold, the native under it, play, a source tag, grouped by
 * scenario, newest first, with search. Long-press to edit or delete (with Undo).
 * SCEN-07 Pocket cards live in the second segment.
 */
export default function PhrasesTab() {
  const { colors } = useTheme();
  const t = useT();
  const ui = useSettings((s) => s.uiLanguage);
  const premium = useEntitlement((e) => e.premium);
  const [seg, setSeg] = useState<'phrases' | 'cards'>('phrases');
  const [q, setQ] = useState('');
  const { data: phrases } = useQuery((db) => listPhrases(db, q), [q], ['phrases']);
  const { data: cards } = useQuery((db) => listPocketCards(db), [], ['cards']);

  const groups = useMemo(() => {
    const m = new Map<string, Phrase[]>();
    for (const p of phrases ?? []) {
      const k = p.scenarioTitle ?? t('phr.other');
      m.set(k, [...(m.get(k) ?? []), p]);
    }
    return [...m.entries()];
  }, [phrases, t]);

  const actions = (p: Phrase) =>
    showActions(
      [
        { label: t('phr.edit'), icon: 'pencil', onPress: () => prompt({ title: t('phr.edit'), initial: p.native, onSubmit: (v) => updatePhraseNative(p.id, v) }) },
        {
          label: t('common.delete'),
          icon: 'trash',
          destructive: true,
          onPress: async () => {
            const removed = await deletePhrase(p.id);
            if (removed) toast(t('phr.deleted'), { label: t('common.undo'), onPress: () => restorePhrase(removed) });
          },
        },
      ],
      p.en,
    );

  return (
    <Screen>
      <Text variant="display" style={{ marginTop: space.lg }} accessibilityRole="header">
        {t('phr.title')}
      </Text>
      <View style={{ marginTop: space.lg }}>
        <Segmented value={seg} onChange={setSeg} options={[{ value: 'phrases', label: t('phr.segPhrases') }, { value: 'cards', label: t('phr.segCards') }]} />
      </View>

      {seg === 'phrases' ? (
        <>
          {(phrases?.length ?? 0) > 0 || q ? (
            <View style={{ gap: space.md, marginTop: space.lg }}>
              <Button title={t('phr.practise')} icon="mic" onPress={() => requirePro() && router.push('/review')} />
              {!premium ? <Text variant="caption" center>{t('phr.lockedNote')}</Text> : null}
              <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.line }]}>
                <Icon name="search" size={16} color={colors.faint} />
                <TextInput value={q} onChangeText={setQ} placeholder={t('phr.search')} placeholderTextColor={colors.faint} style={{ flex: 1, color: colors.ink, fontSize: 16, paddingVertical: 10 }} />
              </View>
            </View>
          ) : null}
          {phrases && !phrases.length && !q ? <EmptyState icon="phrases" title={t('phr.emptyTitle')} body={t('phr.emptyBody')} /> : null}
          {groups.map(([title, list]) => (
            <Section key={title} title={title}>
              {list.map((p) => (
                <Pressable key={p.id} onLongPress={() => actions(p)} delayLongPress={350} accessibilityHint={t('phr.edit')} style={[styles.row, { borderColor: colors.line }]}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text variant="bodyStrong">{p.en}</Text>
                    {p.native ? <Text variant="caption">{p.native}</Text> : null}
                    <SourceTag source={p.source} />
                  </View>
                  <PlayButton text={p.en} />
                  <Pressable accessibilityRole="button" accessibilityLabel={t('phr.edit')} onPress={() => actions(p)} hitSlop={8}>
                    <Icon name="more" size={18} color={colors.faint} />
                  </Pressable>
                </Pressable>
              ))}
            </Section>
          ))}
        </>
      ) : (
        <View style={{ marginTop: space.lg, gap: space.md }}>
          {cards && !cards.length ? <EmptyState icon="cards" title={t('phr.segCards')} body={t('phr.cardsEmpty')} /> : null}
          {cards?.map((c) => (
            <Pressable key={c.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/pocket/[id]', params: { id: c.id } })} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
              <Icon name="cards" size={22} color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{c.title}</Text>
                <Text variant="caption">
                  {c.titleNative ? `${c.titleNative} · ` : ''}
                  {formatDate(c.createdAt, ui)}
                </Text>
              </View>
              <Icon name="chevronRight" size={14} color={colors.faint} />
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg },
});
