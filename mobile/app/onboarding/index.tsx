import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { restore } from '@/src/services/purchases';
import { useSettings } from '@/src/store/settings';
import { fonts, radius, space, useTheme } from '@/src/theme';
import { Badge, Button, Icon, Row, Text, toast } from '@/src/ui';

/** ACT-01: one screen that shows the outcome, with a path for returning users. */
export default function Welcome() {
  const { colors } = useTheme();
  const set = useSettings((s) => s.set);
  const [restoring, setRestoring] = useState(false);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <View style={{ flex: 1, paddingHorizontal: space.xl, justifyContent: 'center', gap: space.xxl }}>
        {/* The outcome, drawn as a finished note card. */}
        <View style={[styles.note, { backgroundColor: colors.surface, borderColor: colors.line }]} accessibilityLabel="Example sermon note">
          <Row style={{ justifyContent: 'space-between' }}>
            <Text variant="label">Sunday · 42 min</Text>
            <Badge label="Notes ready" />
          </Row>
          <Text variant="title">Peace That Guards</Text>
          <Text muted>Peace isn’t the absence of trouble. It’s the presence of a guard.</Text>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {['Philippians 4:6–7', 'Isaiah 26:3', '1 Peter 5:7'].map((r) => (
              <View key={r} style={[styles.verse, { backgroundColor: colors.goldSoft }]}>
                <Text variant="caption" color={colors.gold} style={{ fontWeight: '600' }}>
                  {r}
                </Text>
              </View>
            ))}
          </Row>
          <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
            <Row gap={6}>
              <Icon name="cards" size={16} color={colors.accent} />
              <Text variant="caption">8 review cards</Text>
            </Row>
            <Text variant="caption">6-day plan</Text>
          </Row>
        </View>

        <View style={{ gap: space.md }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 38, lineHeight: 44, color: colors.ink }}>Hear it.{'\n'}Keep it.</Text>
          <Text muted style={{ fontSize: 17, lineHeight: 25 }}>
            Record or paste a sermon. Get notes, every verse, and review cards in minutes, then carry it through your week.
          </Text>
        </View>
      </View>
      <View style={{ paddingHorizontal: space.xl, gap: space.sm, paddingBottom: space.sm }}>
        <Button title="Get started" onPress={() => router.push('/onboarding/intro')} />
        <Button
          title="I already have an account"
          variant="ghost"
          loading={restoring}
          onPress={async () => {
            setRestoring(true);
            const r = await restore();
            setRestoring(false);
            if (r === 'restored') {
              set({ onboardingDone: true });
              router.replace('/');
            } else {
              toast(r === 'none' ? 'No subscription found. Start with a few questions instead.' : 'Couldn’t check right now. Try again in a moment.');
            }
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  note: { borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: space.xl, gap: space.sm, transform: [{ rotate: '-1.5deg' }] },
  verse: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
});
