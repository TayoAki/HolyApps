import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api } from '@/src/api/client';
import type { Template, TaskSummary } from '@/src/api/contract';
import { CreditsPill, FileBadge } from '@/src/components/bits';
import { Composer } from '@/src/components/Composer';
import { ApprovalCard, QuestionCard } from '@/src/components/NeedsYou';
import { showActions } from '@/src/components/Sheets';
import { RecentRow, RunningRow } from '@/src/components/TaskRows';
import { useT } from '@/src/i18n';
import { homeSections } from '@/src/lib/live';
import { relative } from '@/src/lib/format';
import { refreshMe } from '@/src/services/account';
import { useComposer } from '@/src/store/composer';
import { useSession } from '@/src/store/session';
import { useSettings } from '@/src/store/settings';
import { useTasks } from '@/src/store/tasks';
import { useTemplates } from '@/src/store/templates';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Button, Chip, Icon, IconButton, Row, Section, Text, toast } from '@/src/ui';
import { SearchField } from '@/src/ui/sheet';

type Filter = 'all' | 'favourites' | 'scheduled' | 'failed';

/** ASK-01 composer on top, then TASK-01: Needs you, Running, Recent. A new user gets ACT-06 starters instead. */
export default function Home() {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const { list, listAt, refreshList } = useTasks();
  const me = useSession((s) => s.me);
  const workType = useSettings((s) => s.workType);
  const templates = useTemplates((s) => s.items);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [results, setResults] = useState<TaskSummary[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [typing, setTyping] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void refreshList().catch(() => {});
      void refreshMe();
      void useTemplates.getState().load(locale, workType);
      const live = useTasks.getState().list.some((x) => ['queued', 'running', 'needs_you'].includes(x.status));
      const id = setInterval(() => void refreshList().catch(() => {}), live ? 5000 : 30000);
      return () => clearInterval(id);
    }, [refreshList, locale, workType]),
  );

  const sections = useMemo(() => homeSections(list), [list]);
  const recent = useMemo(() => {
    const r = sections.recent;
    if (filter === 'favourites') return r.filter((x) => x.favourite);
    if (filter === 'scheduled') return r.filter((x) => x.scheduleId);
    if (filter === 'failed') return r.filter((x) => x.status === 'failed' || x.status === 'canceled');
    return r;
  }, [sections.recent, filter]);

  const search = async (text: string) => {
    setQ(text);
    if (!text.trim()) return setResults(null);
    try {
      setResults((await api.tasks({ q: text.trim() })).items);
    } catch {
      setResults([]);
    }
  };

  const rowMenu = (task: TaskSummary) =>
    showActions(
      [
        {
          label: task.favourite ? t('home.unfavourite') : t('home.favourite'),
          icon: 'star',
          onPress: async () => {
            await api.patchTask(task.id, { favourite: !task.favourite }).catch(() => {});
            void refreshList();
          },
        },
        {
          label: t('home.archive'),
          icon: 'archive',
          onPress: async () => {
            await api.patchTask(task.id, { archived: true }).catch(() => {});
            void refreshList();
            toast(t('home.archived'), { label: t('home.undo'), onPress: () => void api.patchTask(task.id, { archived: false }).then(() => refreshList()) });
          },
        },
      ],
      task.title,
    );

  const starters = templates.slice(0, 3);
  const isNew = useTasks((s) => s.listLoaded) && list.length === 0;
  const credits = me?.credits;
  const lowDays = credits?.renewsAt ? Math.max(0, Math.ceil((Date.parse(credits.renewsAt) - Date.now()) / 86_400_000)) : null;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: 140, gap: space.md, maxWidth: 680, width: '100%', alignSelf: 'center' }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              setSearchOpen(true);
              await Promise.all([refreshList().catch(() => {}), refreshMe()]);
              setRefreshing(false);
            }}
          />
        }>
        <Row style={{ justifyContent: 'space-between', paddingTop: space.md }}>
          <Text variant="title" style={{ flex: 1 }} accessibilityRole="header">
            {t('home.greeting')}
          </Text>
          <Row gap={space.xs}>
            <IconButton name="search" label={t('home.search')} onPress={() => setSearchOpen((v) => !v)} />
            <CreditsPill />
          </Row>
        </Row>

        {searchOpen ? <SearchField value={q} onChangeText={search} placeholder={t('home.search')} /> : null}

        <Composer onFocusChange={setTyping} />

        {!typing ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            {templates.slice(0, 4).map((tpl) => (
              <Chip key={tpl.id} label={tpl.title} onPress={() => useComposer.getState().useTemplate(tpl)} />
            ))}
            <Chip label={t('home.moreTemplates')} icon="sparkles" tone="accent" onPress={() => router.push('/templates')} />
          </ScrollView>
        ) : null}

        {credits?.low && !credits.firstTaskFree ? (
          <Row style={[styles.banner, { backgroundColor: colors.warnSoft }]}>
            <Icon name="sparkles" size={15} color={colors.warn} />
            <Text variant="caption" color={colors.warn} style={{ flex: 1 }}>
              {lowDays !== null ? t('home.lowBanner', { n: credits.balance, days: lowDays }) : t('home.lowBannerFree', { n: credits.balance })}
            </Text>
            <Text variant="captionStrong" color={colors.warn} onPress={() => router.push('/credits')}>
              {t('home.getMore')}
            </Text>
          </Row>
        ) : null}

        {results ? (
          <Section title={t('home.search')}>
            {results.length ? results.map((x) => <RecentRow key={x.id} task={x} />) : <Text muted>{t('home.noMatches')}</Text>}
          </Section>
        ) : isNew ? (
          <Section title={t('home.startersTitle')} action={credits?.firstTaskFree ? <Badge label={t('home.startersSub')} tone="success" /> : undefined}>
            {starters.map((tpl) => (
              <StarterCard key={tpl.id} tpl={tpl} free={!!credits?.firstTaskFree} />
            ))}
          </Section>
        ) : (
          <>
            {sections.needsYou.length ? (
              <Section title={`${t('home.needsYou')} · ${sections.needsYou.length}`}>
                {sections.needsYou.map((x) =>
                  x.question ? (
                    <QuestionCard key={x.id} taskId={x.id} question={x.question} compact title={x.title} />
                  ) : x.approval ? (
                    <ApprovalCard key={x.id} taskId={x.id} approval={x.approval} compact />
                  ) : (
                    <RunningRow key={x.id} task={x} />
                  ),
                )}
              </Section>
            ) : null}
            {sections.running.length ? (
              <Section title={t('home.running')}>
                {sections.running.map((x) => (
                  <RunningRow key={x.id} task={x} />
                ))}
              </Section>
            ) : null}
            <Section title={t('home.recent')} action={listAt ? <Text variant="caption">{t('common.updated', { time: relative(new Date(listAt).toISOString(), locale) })}</Text> : undefined}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingBottom: space.xs }}>
                {(['all', 'favourites', 'scheduled', 'failed'] as Filter[]).map((f) => (
                  <Chip key={f} label={t(`home.${f}`)} selected={filter === f} onPress={() => setFilter(f)} />
                ))}
              </ScrollView>
              {recent.length ? recent.map((x) => <RecentRow key={x.id} task={x} onLongPress={() => rowMenu(x)} />) : <Text muted style={{ paddingVertical: space.md }}>{t('home.noRecent')}</Text>}
            </Section>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/** ACT-06: a starter card with the files it makes, "Free" in green, and "Use a sample". */
function StarterCard({ tpl, free }: { tpl: Template; free: boolean }) {
  const { colors } = useTheme();
  const { t } = useT();
  const sample = () => {
    useComposer.getState().useTemplate(tpl, true);
    router.push('/plan');
  };
  return (
    <Pressable accessibilityRole="button" onPress={() => (tpl.sample ? sample() : useComposer.getState().useTemplate(tpl))} style={({ pressed }) => [styles.starter, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.85 : 1 }]}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text variant="bodyStrong">{tpl.title}</Text>
          <Text variant="caption">{tpl.subtitle}</Text>
        </View>
        <Row gap={4}>
          {tpl.outputs.map((o) => (
            <FileBadge key={o} kind={o} size={24} />
          ))}
        </Row>
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="captionStrong" color={free ? colors.success : colors.muted}>
          {free ? t('common.free') : t('templates.typical', { n: tpl.typicalCredits })}
        </Text>
        {tpl.sample ? <Button title={tpl.sample.label} size="md" variant="secondary" icon="sparkles" onPress={sample} style={{ minHeight: 36 }} /> : null}
      </Row>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm },
  starter: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.md },
});

