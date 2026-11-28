import { router } from 'expo-router';
import * as StoreReview from 'expo-store-review';
import { View } from 'react-native';

import { OnboardingFrame } from '@/src/components/OnboardingFrame';
import { useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Button, Icon, Row, Text } from '@/src/ui';

/**
 * ACT-05: a rating ask after the user has invested in setup. Both buttons continue, and we
 * never filter by sentiment (App Review guideline 5.6.1). The system may not show its sheet.
 */
export default function Rate() {
  const { colors } = useTheme();
  const { ratingPrompts, set } = useSettings();
  const next = () => router.push('/onboarding/paywall');
  return (
    <OnboardingFrame
      back={false}
      footer={
        <>
          <Button
            title="Rate Kept"
            icon="star"
            onPress={async () => {
              set({ ratingPrompts: ratingPrompts + 1, lastRatingPromptAt: Date.now() });
              try {
                if (await StoreReview.isAvailableAsync()) await StoreReview.requestReview();
              } catch {
                // ignore; continue either way
              }
              next();
            }}
          />
          <Button title="Not now" variant="ghost" onPress={next} />
        </>
      }>
      <View style={{ flex: 1, justifyContent: 'center', gap: space.lg }}>
        <Row gap={6} style={{ justifyContent: 'center' }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <Icon key={i} name="star" size={30} color={colors.gold} />
          ))}
        </Row>
        <Text variant="display" center>
          Help other believers find Kept
        </Text>
        <Text muted center>
          We’re a small team. A quick rating helps people looking for a better way to keep Sunday’s sermon.
        </Text>
      </View>
    </OnboardingFrame>
  );
}
