import { useState } from 'react';
import { View } from 'react-native';

import type { Area, Level, UiLanguage } from '@/src/api/contract';
import { BottomSheet } from '@/src/components/BottomSheet';
import { ALL_LANGUAGES, languageOption } from '@/src/content/languages';
import { AREAS } from '@/src/content/catalogue';
import { useT, type StringKey } from '@/src/i18n';
import { defaultSpeed, useSettings } from '@/src/store/settings';
import { space } from '@/src/theme';
import { Chip, Divider, ListRow, Screen, Section, Segmented, Text, TopBar } from '@/src/ui';

/** ACC-05 Languages & level: I speak, App language, My level, My situations. */
export default function Languages() {
  const t = useT();
  const s = useSettings();
  const [picking, setPicking] = useState(false);
  const own = languageOption(s.nativeLanguage);
  const toggle = (a: Area) => {
    const has = s.situations.includes(a);
    if (!has && s.situations.length >= 3) return;
    s.set({ situations: has ? s.situations.filter((x) => x !== a) : [...s.situations, a] });
  };
  return (
    <Screen edges={['top', 'bottom']} padded={false}>
      <TopBar title={t('langs.title')} />
      <View style={{ paddingHorizontal: space.xl, paddingBottom: space.xl }}>
        <ListRow icon="globe" title={t('langs.iSpeak')} subtitle={`${own.flag} ${own.own} · ${own.english}`} onPress={() => setPicking(true)} />
        <Section title={t('langs.app')}>
          <Segmented<UiLanguage>
            value={s.uiLanguage}
            onChange={(v) => s.set({ uiLanguage: v, uiChosen: true })}
            options={[
              { value: 'es', label: 'Español' },
              { value: 'pt-BR', label: 'Português' },
              { value: 'en', label: 'English' },
            ]}
          />
        </Section>
        <Section title={t('langs.level')}>
          {(['A1', 'A2', 'B1', 'B2'] as Level[]).map((l, i) => (
            <View key={l}>
              {i ? <Divider /> : null}
              <ListRow title={t(`langs.level.${l}` as StringKey)} chevron={false} right={s.level === l ? <Text>✓</Text> : undefined} onPress={() => s.set({ level: l, speed: defaultSpeed(l) })} />
            </View>
          ))}
        </Section>
        <Section title={t('langs.situations')}>
          <Text variant="caption">{t('quiz.sit.sub')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {AREAS.map((a) => (
              <Chip key={a} label={t(`sit.${a}` as StringKey)} selected={s.situations.includes(a)} onPress={() => toggle(a)} />
            ))}
          </View>
        </Section>
      </View>
      <BottomSheet visible={picking} onClose={() => setPicking(false)} title={t('langs.iSpeak')}>
        {ALL_LANGUAGES.map((l) => (
          <ListRow
            key={l.tag}
            title={`${l.flag}  ${l.own}`}
            subtitle={l.english}
            chevron={false}
            right={s.nativeLanguage === l.tag ? <Text>✓</Text> : undefined}
            onPress={() => {
              s.set({ nativeLanguage: l.tag });
              setPicking(false);
            }}
          />
        ))}
      </BottomSheet>
    </Screen>
  );
}
