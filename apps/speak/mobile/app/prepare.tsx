import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';

import { api, friendlyError } from '@/src/api/client';
import { CharacterPicker } from '@/src/components/CharacterPicker';
import { saveCustomScenario } from '@/src/db/repo';
import { useT } from '@/src/i18n';
import { requirePro } from '@/src/lib/gates';
import { addDays, isoDate } from '@/src/lib/util';
import { scheduleUpcoming } from '@/src/services/notifications';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Chip, IconButton, Row, Screen, Section, Text, toast } from '@/src/ui';

/**
 * SCEN-03 Prepare for a real conversation: "What's coming up? Tell us in your language." One
 * field with examples and an optional date; the server writes the roles, 3 tasks, 5 phrases and
 * one likely complication. Saved under "Your situations", with a reminder the evening before.
 */
export default function Prepare() {
  const { colors } = useTheme();
  const t = useT();
  const s = useSettings();
  const [text, setText] = useState(s.upcoming ?? '');
  const [days, setDays] = useState<number | null>(null);
  const [character, setCharacter] = useState(s.characterFor.custom);
  const [busy, setBusy] = useState(false);

  const make = async () => {
    if (!requirePro(t('talk.prepare'))) return;
    setBusy(true);
    try {
      const when = days === null ? undefined : isoDate(addDays(new Date(), days));
      const { scenario } = await api.customScenario({ description: text.trim(), nativeLanguage: s.nativeLanguage, uiLanguage: s.uiLanguage, level: s.level, characterId: character, ...(when ? { when } : {}) });
      await saveCustomScenario(scenario);
      s.set({ characterFor: { ...s.characterFor, custom: character }, upcoming: undefined });
      if (when) scheduleUpcoming(scenario.title, when, scenario.id).catch(() => {});
      router.replace({ pathname: '/scenario/[id]', params: { id: scenario.id, custom: '1' } });
    } catch (e) {
      toast(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  if (busy)
    return (
      <Screen scroll={false} edges={['top', 'bottom']}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg }}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text variant="title" center>
            {t('prep.making')}
          </Text>
          <Text variant="caption" center>
            {t('brief.advice')}
          </Text>
        </View>
      </Screen>
    );

  return (
    <Screen edges={['top', 'bottom']}>
      <Row style={{ marginTop: space.sm }}>
        <IconButton name="chevronLeft" label={t('common.back')} onPress={() => router.back()} />
      </Row>
      <Text variant="display">{t('prep.title')}</Text>
      <Text muted>{t('prep.sub')}</Text>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={t('prep.placeholder')}
        placeholderTextColor={colors.faint}
        multiline
        style={[styles.input, { color: colors.ink, backgroundColor: colors.surface, borderColor: colors.line }]}
        accessibilityLabel={t('prep.title')}
      />
      <View style={styles.chips}>
        {(['prep.ex1', 'prep.ex2', 'prep.ex3'] as const).map((k) => (
          <Chip key={k} label={t(k)} onPress={() => setText(t(k))} />
        ))}
      </View>
      <Section title={t('prep.when')}>
        <View style={styles.chips}>
          <Chip label={t('prep.noDate')} selected={days === null} onPress={() => setDays(null)} />
          <Chip label={t('prep.today')} selected={days === 0} onPress={() => setDays(0)} />
          <Chip label={t('prep.tomorrow')} selected={days === 1} onPress={() => setDays(1)} />
          {[2, 3, 5, 7].map((n) => (
            <Chip key={n} label={t('prep.inDays', { n })} selected={days === n} onPress={() => setDays(n)} />
          ))}
        </View>
      </Section>
      <Section title={t('prep.talkWith')}>
        <CharacterPicker value={character} onChange={setCharacter} />
      </Section>
      <Button title={t('prep.make')} icon="sparkles" disabled={text.trim().length < 6} onPress={make} style={{ marginTop: space.xl }} />
      <Text variant="caption" center style={{ marginTop: space.sm }}>
        {t('brief.advice')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 120, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, fontSize: 17, textAlignVertical: 'top', marginTop: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
});
