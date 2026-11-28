import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import type { Scenario } from '@/src/api/contract';
import { ScenarioCard } from '@/src/components/common';
import { byArea, searchScenarios } from '@/src/content/catalogue';
import { useQuery } from '@/src/db/client';
import { listConversations, listCustomScenarios } from '@/src/db/repo';
import { useT } from '@/src/i18n';
import { useEntitlement } from '@/src/services/purchases';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Icon, Row, Screen, Section, Text, type IconName } from '@/src/ui';

/**
 * SCEN-01 Scenario library: search (English and native titles), "Prepare for a real
 * conversation" and "Free talk", the learner's own situations, then rows by life area.
 * Locked for non-subscribers: cards stay visible, Start opens the paywall (ACC-03).
 */
export default function TalkTab() {
  const { colors } = useTheme();
  const t = useT();
  const s = useSettings();
  const premium = useEntitlement((e) => e.premium);
  const [q, setQ] = useState('');
  const { data } = useQuery(async (db) => ({ conversations: await listConversations(db, 300), custom: await listCustomScenarios(db) }), [], ['conversations', 'custom']);
  const done = useMemo(() => new Set((data?.conversations ?? []).filter((c) => c.learnerTurns > 0).map((c) => c.scenario.id)), [data]);
  const rows = useMemo(() => byArea(s.uiLanguage, s.situations), [s.uiLanguage, s.situations]);
  const results = useMemo(() => searchScenarios(q, s.uiLanguage), [q, s.uiLanguage]);
  const open = (sc: Scenario, custom = false) => router.push({ pathname: '/scenario/[id]', params: { id: sc.id, ...(custom ? { custom: '1' } : {}) } });

  return (
    <Screen>
      <Text variant="display" style={{ marginTop: space.lg }} accessibilityRole="header">
        {t('talk.title')}
      </Text>
      <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <Icon name="search" size={16} color={colors.faint} />
        <TextInput value={q} onChangeText={setQ} placeholder={t('talk.search')} placeholderTextColor={colors.faint} style={{ flex: 1, color: colors.ink, fontSize: 16, paddingVertical: 12 }} accessibilityLabel={t('talk.search')} />
      </View>

      {q.trim() ? (
        <View style={{ gap: space.md, marginTop: space.lg }}>
          {results.length ? (
            results.map((sc) => <ScenarioCard key={sc.id} width="100%" scenario={sc} done={done.has(sc.id)} locked={!premium} onPress={() => open(sc)} />)
          ) : (
            <Text muted>{t('talk.noResults', { q })}</Text>
          )}
        </View>
      ) : (
        <>
          <View style={{ gap: space.md, marginTop: space.lg }}>
            <BigCard icon="calendar" title={t('talk.prepare')} body={t('talk.prepareSub')} onPress={() => router.push('/prepare')} tone="accent" locked={!premium} />
            <BigCard icon="talk" title={t('talk.free')} body={t('talk.freeSub')} onPress={() => router.push('/free-talk')} locked={!premium} />
          </View>
          {data?.custom.length ? (
            <Section title={t('talk.yours')}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md }}>
                {data.custom.map((sc) => (
                  <ScenarioCard key={sc.id} scenario={sc} done={done.has(sc.id)} onPress={() => open(sc, true)} />
                ))}
              </ScrollView>
            </Section>
          ) : null}
          {rows.map((r) => (
            <Section key={r.area} title={t(`area.${r.area}`)}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md }}>
                {r.scenarios.map((sc) => (
                  <ScenarioCard key={sc.id} scenario={sc} done={done.has(sc.id)} locked={!premium} onPress={() => open(sc)} />
                ))}
              </ScrollView>
            </Section>
          ))}
        </>
      )}
    </Screen>
  );
}

function BigCard({ icon, title, body, onPress, tone, locked }: { icon: IconName; title: string; body: string; onPress: () => void; tone?: 'accent'; locked?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.big, { backgroundColor: tone ? colors.accentSoft : colors.surface, borderColor: tone ? 'transparent' : colors.line, opacity: pressed ? 0.85 : 1 }]}>
      <View style={[styles.bigIcon, { backgroundColor: tone ? colors.surface : colors.surface2 }]}>
        <Icon name={icon} size={22} color={colors.accent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Row gap={6}>
          <Text variant="bodyStrong" style={{ flexShrink: 1 }}>
            {title}
          </Text>
          {locked ? <Icon name="lock" size={12} color={colors.muted} /> : null}
        </Row>
        <Text variant="caption">{body}</Text>
      </View>
      <Icon name="chevronRight" size={14} color={colors.faint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.md, marginTop: space.lg },
  big: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg },
  bigIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
