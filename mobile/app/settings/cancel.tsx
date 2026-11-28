import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { OptionCard } from '@/src/components/OnboardingFrame';
import { useQuery } from '@/src/db/client';
import { totals } from '@/src/db/repo';
import { openManageSubscription } from '@/src/services/purchases';
import { space } from '@/src/theme';
import { Button, Card, Screen, Text, TopBar } from '@/src/ui';
import { plural } from '@/src/lib/util';

const REASONS = [
  { key: 'price', label: 'It’s too expensive', reply: 'The yearly plan works out much cheaper per week. You can switch to it in your App Store subscriptions.' },
  { key: 'some_sundays', label: 'I only need it some Sundays', reply: 'Your notes, cards and Bible stay readable if you cancel. Come back any Sunday and pick up where you left off.' },
  { key: 'accuracy', label: 'The notes weren’t accurate', reply: 'Recording closer to the speaker helps a lot. You can also fix any verse from the note. Tell us what went wrong in Report a problem.' },
  { key: 'church_notes', label: 'My church already gives notes', reply: 'Kept can still turn those into cards and a weekly plan. Try typing them in with Type notes.' },
  { key: 'other', label: 'Something else', reply: 'Thank you for trying Kept. Your notes stay on this phone.' },
];

/** ACC-06: a recap of what they'd keep, one question, a matched reply, then Apple's sheet. */
export default function Cancel() {
  const [reason, setReason] = useState<string | null>(null);
  const { data } = useQuery(() => totals(), [], ['notes', 'cards']);
  const picked = REASONS.find((r) => r.key === reason);
  return (
    <Screen padded={false}>
      <TopBar title="Before you go" />
      <View style={{ paddingHorizontal: space.xl, gap: space.md }}>
        {data ? (
          <Card tone="accent">
            <Text variant="heading">You’ve kept {plural(data.sermons, 'sermon')}</Text>
            <Text muted>
              {plural(data.reviews, 'card')} reviewed and {plural(data.devotionals, 'devotional')} completed. All of it stays on this phone either way.
            </Text>
          </Card>
        ) : null}
        <Text variant="title">What’s the main reason?</Text>
        {REASONS.map((r) => (
          <OptionCard key={r.key} label={r.label} selected={reason === r.key} onPress={() => setReason(r.key)} />
        ))}
        {picked ? <Text>{picked.reply}</Text> : null}
        <Button title="Keep my subscription" onPress={() => router.back()} />
        <Button title="Continue to cancel" variant="ghost" disabled={!reason} onPress={openManageSubscription} />
      </View>
    </Screen>
  );
}
