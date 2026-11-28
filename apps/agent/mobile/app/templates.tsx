import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Template, TemplateCategory } from '@/src/api/contract';
import { FileBadge } from '@/src/components/bits';
import { useT } from '@/src/i18n';
import { useComposer } from '@/src/store/composer';
import { useSettings } from '@/src/store/settings';
import { useTemplates } from '@/src/store/templates';
import { radius, space, useTheme } from '@/src/theme';
import { Chip, Icon, Row, Text, TopBar } from '@/src/ui';
import type { IconName } from '@/src/ui/Icon';
import { SearchField } from '@/src/ui/sheet';

const CATS: ('all' | TemplateCategory)[] = ['all', 'research', 'spreadsheets', 'slides', 'writing', 'sales', 'admin'];
const ICON: Record<string, IconName> = { receipt: 'receipt', table: 'table', chart: 'chart', people: 'people', doc: 'doc', sparkles: 'sparkles', slides: 'slides', mail: 'mail', list: 'list', checklist: 'checklist', search: 'search', photo: 'photo', map: 'map', megaphone: 'megaphone' };

/** ASK-05: category chips, search, rows with the files each makes and a typical cost. */
export default function Templates() {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const workType = useSettings((s) => s.workType);
  const { items, load } = useTemplates();
  const [cat, setCat] = useState<'all' | TemplateCategory>('all');
  const [q, setQ] = useState('');
  useEffect(() => {
    void load(locale, workType);
  }, [load, locale, workType]);
  const list = useMemo(() => items.filter((x) => (cat === 'all' || x.category === cat) && (!q || `${x.title} ${x.subtitle}`.toLowerCase().includes(q.toLowerCase()))), [items, cat, q]);
  const pick = (tpl: Template, sample: boolean) => {
    useComposer.getState().useTemplate(tpl, sample);
    if (sample) router.replace('/plan');
    else router.back();
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <TopBar close title={t('templates.title')} />
      <View style={{ paddingHorizontal: space.xl, gap: space.md, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
        <SearchField value={q} onChangeText={setQ} placeholder={t('templates.search')} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {CATS.map((c) => (
            <Chip key={c} label={t(`templates.${c}`)} selected={cat === c} onPress={() => setCat(c)} />
          ))}
        </ScrollView>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: 80, paddingTop: space.md, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
        {list.length ? null : <Text muted>{t('templates.empty')}</Text>}
        {list.map((tpl) => (
          <Pressable key={tpl.id} accessibilityRole="button" onPress={() => pick(tpl, false)} style={({ pressed }) => [styles.row, { borderBottomColor: colors.line, opacity: pressed ? 0.7 : 1 }]}>
            <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}>
              <Icon name={ICON[tpl.icon] ?? 'sparkles'} size={18} color={colors.accent} />
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text variant="bodyStrong">{tpl.title}</Text>
              <Text variant="caption">{tpl.subtitle}</Text>
              <Row gap={6} style={{ marginTop: 2 }}>
                {tpl.outputs.map((o) => (
                  <FileBadge key={o} kind={o} size={20} />
                ))}
                <Text variant="caption">{t('templates.typical', { n: tpl.typicalCredits })}</Text>
              </Row>
              {tpl.sample ? (
                <Text variant="captionStrong" color={colors.accent} onPress={() => pick(tpl, true)} accessibilityRole="button" style={{ marginTop: 2 }}>
                  {tpl.sample.label}
                </Text>
              ) : null}
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth, alignItems: 'flex-start' },
  icon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
