import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CharacterPicker } from '@/src/components/CharacterPicker';
import { useT } from '@/src/i18n';
import { startConversation } from '@/src/lib/gates';
import { useSettings } from '@/src/store/settings';
import { space } from '@/src/theme';
import { Button, Chip, IconButton, Row, Screen, Section, Text } from '@/src/ui';

const TOPICS = ['day', 'country', 'job', 'family', 'news'] as const;
const TOPIC_EN: Record<(typeof TOPICS)[number], string> = { day: 'your day', country: 'your country', job: 'your job', family: 'your family', news: 'the news' };

/** SCEN-05 Free talk: pick a character (SCEN-04), maybe a topic, then the same patient conversation. */
export default function FreeTalk() {
  const t = useT();
  const s = useSettings();
  const [character, setCharacter] = useState(s.characterFor.free);
  const [topic, setTopic] = useState<(typeof TOPICS)[number] | null>(null);
  return (
    <Screen edges={['top', 'bottom']}>
      <Row style={{ marginTop: space.sm }}>
        <IconButton name="chevronLeft" label={t('common.back')} onPress={() => router.back()} />
      </Row>
      <Text variant="display">{t('free.title')}</Text>
      <Section title={t('free.pick')}>
        <CharacterPicker value={character} onChange={setCharacter} />
      </Section>
      <Section title={t('free.topic')}>
        <View style={styles.chips}>
          {TOPICS.map((k) => (
            <Chip key={k} label={t(`free.topic.${k}`)} selected={topic === k} onPress={() => setTopic(topic === k ? null : k)} />
          ))}
        </View>
      </Section>
      <Text variant="caption" style={{ marginTop: space.lg }}>
        {t('free.remember')}
      </Text>
      <Button
        title={t('free.start')}
        icon="mic"
        style={{ marginTop: space.lg }}
        onPress={() => {
          s.set({ characterFor: { ...s.characterFor, free: character } });
          startConversation({ kind: 'free', characterId: character, ...(topic ? { topic: TOPIC_EN[topic] } : {}) }, t('free.title'));
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });
