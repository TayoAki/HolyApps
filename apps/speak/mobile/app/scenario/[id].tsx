import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PlayButton, Portrait } from '@/src/components/common';
import { catalogueScenario } from '@/src/content/catalogue';
import { useQuery } from '@/src/db/client';
import { getCustomScenario } from '@/src/db/repo';
import { useT } from '@/src/i18n';
import { formatDate, parseIsoDate } from '@/src/lib/util';
import { useEntitlement } from '@/src/services/purchases';
import { useSettings } from '@/src/store/settings';
import { AREA_TONES, radius, space, useTheme } from '@/src/theme';
import { AREA_ICON, Button, Icon, IconButton, Row, Screen, Section, Text } from '@/src/ui';

/**
 * SCEN-02 Scenario brief & warm-up: where you are, who you'll talk to, 3 tasks with the native
 * text under each, key phrases (open for A1), an optional 30-second warm-up, Start.
 */
export default function Brief() {
  const { colors, scheme } = useTheme();
  const t = useT();
  const { id, custom } = useLocalSearchParams<{ id: string; custom?: string }>();
  const s = useSettings();
  const premium = useEntitlement((e) => e.premium);
  const { data: customScenario } = useQuery((db) => (custom ? getCustomScenario(db, id) : Promise.resolve(null)), [id, custom], ['custom']);
  const scenario = custom ? customScenario : catalogueScenario(id, s.uiLanguage);
  const [phrasesOpen, setPhrasesOpen] = useState(s.level === 'A1');
  if (!scenario) return <Screen>{null}</Screen>;

  const tones = AREA_TONES[scenario.area] ?? AREA_TONES.health!;
  const params = custom ? { kind: 'custom', customId: scenario.id, characterId: scenario.characterId } : { kind: 'scenario', scenarioId: scenario.id };
  const start = (inputMode?: 'hold') => {
    if (!premium) {
      router.push({ pathname: '/paywall', params: { reason: `${scenario.title}${scenario.titleNative ? ` · ${scenario.titleNative}` : ''}` } });
      return;
    }
    router.replace({ pathname: '/conversation', params: { ...params, ...(inputMode ? { inputMode } : {}) } });
  };

  return (
    <Screen edges={['top', 'bottom']} padded={false}>
      <LinearGradient colors={scheme === 'dark' ? tones.dark : tones.light} style={styles.header}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={[styles.areaIcon, { backgroundColor: scheme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.6)' }]}>
            <Icon name={AREA_ICON[scenario.area] ?? 'talk'} size={22} color={colors.ink} />
          </View>
          <IconButton name="close" label={t('common.close')} onPress={() => router.back()} filled />
        </Row>
        <View style={{ gap: 2 }}>
          <Text variant="display">{scenario.title}</Text>
          {scenario.titleNative ? <Text muted>{scenario.titleNative}</Text> : null}
          <Text variant="caption">
            {t('common.min', { n: scenario.minutes })} · {scenario.level}
            {scenario.when ? ` · ${t('brief.on', { date: formatDate(parseIsoDate(scenario.when).getTime(), s.uiLanguage, { weekday: 'long', month: 'short', day: 'numeric' }) })}` : ''}
          </Text>
        </View>
      </LinearGradient>

      <View style={{ paddingHorizontal: space.xl, gap: space.sm }}>
        <Text style={{ fontSize: 17, lineHeight: 25, marginTop: space.lg }}>{scenario.setting}</Text>
        {scenario.settingNative ? <Text muted>{scenario.settingNative}</Text> : null}
        <Row gap={space.md} style={{ marginTop: space.md }}>
          <Portrait characterId={scenario.characterId} size={44} />
          <Text variant="bodyStrong" style={{ flex: 1 }}>
            {t('brief.youTalkTo', { name: scenario.partnerName, role: scenario.partnerRole })}
          </Text>
        </Row>
        {scenario.area === 'safety' ? (
          <Text variant="caption" color={colors.gold}>
            {t('brief.practiceOnly')}
          </Text>
        ) : null}

        <Section title={t('brief.tasks')}>
          {scenario.tasks.map((x, i) => (
            <Row key={x.id} gap={space.md} style={{ alignItems: 'flex-start' }}>
              <View style={[styles.num, { borderColor: colors.line }]}>
                <Text variant="caption" style={{ fontWeight: '700' }}>
                  {i + 1}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{x.label}</Text>
                {x.labelNative ? <Text variant="caption">{x.labelNative}</Text> : null}
              </View>
            </Row>
          ))}
        </Section>

        {scenario.complication ? (
          <Section title={t('brief.watchFor')}>
            <Text>{scenario.complication}</Text>
            {scenario.complicationNative ? <Text variant="caption">{scenario.complicationNative}</Text> : null}
          </Section>
        ) : null}

        <Section
          title={t('brief.phrases')}
          action={
            <Pressable accessibilityRole="button" onPress={() => setPhrasesOpen((v) => !v)} hitSlop={10}>
              <Icon name={phrasesOpen ? 'chevronUp' : 'chevronDown'} size={16} color={colors.muted} />
            </Pressable>
          }>
          {phrasesOpen
            ? scenario.keyPhrases.map((p) => (
                <Row key={p.en} gap={space.md} style={{ paddingVertical: 4 }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyStrong">{p.en}</Text>
                    {p.native ? <Text variant="caption">{p.native}</Text> : null}
                  </View>
                  <PlayButton text={p.en} characterId={scenario.characterId} />
                </Row>
              ))
            : null}
        </Section>

        <Pressable
          accessibilityRole="button"
          onPress={() => (premium ? router.push({ pathname: '/drill', params: { scenarioId: scenario.id, ...(custom ? { custom: '1' } : {}), warmup: '1' } }) : start())}
          style={[styles.warm, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Icon name="waveform" size={20} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">{t('brief.warmup')}</Text>
            <Text variant="caption">{t('brief.warmupSub')}</Text>
          </View>
          <Icon name="chevronRight" size={14} color={colors.faint} />
        </Pressable>
        {custom ? (
          <>
            <Pressable
              accessibilityRole="button"
              onPress={() => (premium ? router.push({ pathname: '/pocket/[id]', params: { id: 'new', customId: scenario.id } }) : start())}
              style={[styles.warm, { backgroundColor: colors.surface, borderColor: colors.line, marginTop: space.md }]}>
              <Icon name="cards" size={20} color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{t('recap.pocket')}</Text>
                <Text variant="caption">{t('pocket.showHint')}</Text>
              </View>
              <Icon name="chevronRight" size={14} color={colors.faint} />
            </Pressable>
            <Text variant="caption" style={{ marginTop: space.md }}>
              {t('brief.advice')}
            </Text>
          </>
        ) : null}
      </View>

      <View style={{ paddingHorizontal: space.xl, gap: space.xs, marginTop: space.xl }}>
        <Button title={premium ? t('brief.start') : t('brief.startPro')} icon={premium ? 'mic' : 'lock'} onPress={() => start()} />
        {premium ? <Button title={t('brief.holdInstead')} variant="ghost" size="md" onPress={() => start('hold')} /> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { padding: space.xl, gap: space.xl, borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl },
  areaIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  num: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  warm: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, marginTop: space.xl },
});
