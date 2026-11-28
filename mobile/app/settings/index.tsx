import Constants from 'expo-constants';
import { router } from 'expo-router';
import Storage from 'expo-sqlite/kv-store';
import { Switch, View } from 'react-native';

import { isSandboxPurchases } from '@/src/config';
import { sandboxCancel, useEntitlement } from '@/src/services/purchases';
import { useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Badge, Divider, ListRow, Screen, Section, Segmented, Text, TopBar, toast } from '@/src/ui';

export default function Settings() {
  const { colors } = useTheme();
  const s = useSettings();
  const ent = useEntitlement();
  const supportId = (Storage.getItemSync('kept.anonId') ?? '').slice(-8);
  return (
    <Screen padded={false}>
      <TopBar title="Settings" />
      <View style={{ paddingHorizontal: space.xl }}>
        <Section title="Account">
          <ListRow icon="star" title="Subscription" right={<Badge label={ent.premium ? (ent.inTrial ? 'Trial' : 'Premium') : 'Free'} tone={ent.premium ? 'accent' : 'gold'} />} onPress={() => router.push('/settings/subscription')} />
          <ListRow icon="gift" title="Give a friend a free week" onPress={() => router.push('/settings/gift')} />
        </Section>
        <Section title="Your week">
          <ListRow icon="bell" title="Reminders" subtitle="Sunday service, daily step, review" onPress={() => router.push('/settings/reminders')} />
        </Section>
        <Section title="Bible & language">
          <ListRow icon="book" title="Bible translation" subtitle="King James Version. AI answers and studies quote this translation. More translations are coming." chevron={false} />
          <ListRow icon="info" title="Language" subtitle="Follows your phone’s language" chevron={false} />
        </Section>
        <Section title="Appearance">
          <Segmented options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} value={s.appearance} onChange={(v) => s.set({ appearance: v })} />
        </Section>
        <Section title="Privacy & AI">
          <ListRow
            icon="shield"
            title="Ask before sending audio"
            subtitle="Confirm each time a recording is sent for notes"
            chevron={false}
            right={<Switch value={s.askBeforeSendingAudio} onValueChange={(v) => s.set({ askBeforeSendingAudio: v })} trackColor={{ true: colors.accent }} />}
          />
          <ListRow icon="lock" title="Privacy & data" subtitle="What leaves your phone, export, delete" onPress={() => router.push('/settings/privacy')} />
        </Section>
        <Section title="Help">
          <ListRow icon="question" title="Help & FAQ" onPress={() => router.push('/settings/help')} />
          <ListRow icon="info" title="Report a problem" onPress={() => router.push('/settings/report')} />
        </Section>
        {isSandboxPurchases() ? (
          <Section title="Developer (sandbox build)">
            <ListRow icon="refresh" title="Restart onboarding" onPress={() => { s.set({ onboardingDone: false }); router.replace('/onboarding'); }} />
            <ListRow icon="lock" title="Simulate expired subscription" onPress={() => { sandboxCancel(); toast('Subscription expired (sandbox)'); }} />
          </Section>
        ) : null}
        <Divider />
        <Text variant="caption" center style={{ marginTop: space.lg }}>
          Kept {Constants.expoConfig?.version} · Support ID {supportId || '—'}
        </Text>
      </View>
    </Screen>
  );
}
