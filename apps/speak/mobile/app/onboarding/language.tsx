import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { OnboardingFrame } from '@/src/components/OnboardingFrame';
import { MORE_LANGUAGES, TOP_LANGUAGES, type LanguageOption } from '@/src/content/languages';
import { useT } from '@/src/i18n';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Chip, Icon, Text } from '@/src/ui';

const REGIONS = ['mx', 'ca', 'carib', 've', 'co', 'other'] as const;

/**
 * ACT-02 Your language. Native names first with English under them; Spanish and Portuguese on
 * top. Picking one switches the interface at once; other languages keep an English interface
 * but still work for the lifeline. Spanish speakers get an optional "Where are you from?".
 */
export default function LanguageScreen() {
  const { colors } = useTheme();
  const t = useT();
  const { nativeLanguage, region, set } = useSettings();
  const [query, setQuery] = useState('');
  const [showMore, setShowMore] = useState(!TOP_LANGUAGES.some((l) => l.tag === nativeLanguage));

  const pick = (l: LanguageOption) => {
    const ui = l.tag === 'es' ? 'es' : l.tag === 'pt-BR' ? 'pt-BR' : 'en';
    set({ nativeLanguage: l.tag, uiLanguage: ui, uiChosen: true, ...(l.tag !== 'es' ? { region: undefined } : {}) });
  };

  const more = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? MORE_LANGUAGES.filter((l) => l.own.toLowerCase().includes(q) || l.english.toLowerCase().includes(q)) : MORE_LANGUAGES;
  }, [query]);
  const isOther = !TOP_LANGUAGES.some((l) => l.tag === nativeLanguage);

  return (
    <OnboardingFrame progress={0.1} footer={<Button title={t('common.continue')} onPress={() => router.push('/onboarding/quiz')} />}>
      <View style={{ gap: space.xs }}>
        <Text variant="title" accessibilityRole="header">
          {t('lang.title')}
        </Text>
        <Text muted>{t('lang.sub')}</Text>
      </View>
      <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
        {TOP_LANGUAGES.map((l) => (
          <LangRow key={l.tag} l={l} selected={nativeLanguage === l.tag} onPress={() => pick(l)} />
        ))}
      </View>
      {nativeLanguage === 'es' ? (
        <View style={{ gap: space.sm }}>
          <Text variant="heading">{t('lang.regionTitle')}</Text>
          <Text variant="caption">{t('lang.regionSub')}</Text>
          <View style={styles.chips}>
            {REGIONS.map((r) => (
              <Chip key={r} label={t(`lang.region.${r}`)} selected={region === r} onPress={() => set({ region: region === r ? undefined : r })} />
            ))}
          </View>
        </View>
      ) : null}
      {!showMore ? (
        <Pressable accessibilityRole="button" onPress={() => setShowMore(true)} style={styles.moreBtn}>
          <Icon name="globe" size={18} color={colors.accent} />
          <Text color={colors.accent} style={{ fontWeight: '600' }}>
            {t('lang.more')}
          </Text>
        </Pressable>
      ) : (
        <View style={{ gap: space.sm }}>
          <Text variant="label">{t('lang.more')}</Text>
          <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Icon name="search" size={16} color={colors.faint} />
            <TextInput value={query} onChangeText={setQuery} placeholder={t('lang.search')} placeholderTextColor={colors.faint} style={{ flex: 1, color: colors.ink, fontSize: 16, paddingVertical: 10 }} />
          </View>
          {isOther ? (
            <Text variant="caption" color={colors.gold}>
              {t('lang.otherNote')}
            </Text>
          ) : null}
          {more.map((l) => (
            <LangRow key={l.tag} l={l} selected={nativeLanguage === l.tag} onPress={() => pick(l)} compact />
          ))}
        </View>
      )}
    </OnboardingFrame>
  );
}

function LangRow({ l, selected, onPress, compact }: { l: LanguageOption; selected: boolean; onPress: () => void; compact?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        compact && { paddingVertical: space.md },
        { backgroundColor: selected ? colors.accentSoft : colors.surface, borderColor: selected ? colors.accent : colors.line, opacity: pressed ? 0.85 : 1 },
      ]}>
      <Text style={{ fontSize: compact ? 22 : 28 }}>{l.flag}</Text>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{l.own}</Text>
        <Text variant="caption">{l.english}</Text>
      </View>
      {selected ? <Icon name="checkCircle" size={22} color={colors.accent} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 1.5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  moreBtn: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.md },
});
