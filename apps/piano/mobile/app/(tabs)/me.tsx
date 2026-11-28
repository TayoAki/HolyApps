import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
import { View } from 'react-native';

import { config, isSandboxPurchases } from '@/src/config';
import { resetSandboxPlus, useEntitlement } from '@/src/services/purchases';
import { useSettings } from '@/src/store/settings';
import { space } from '@/src/theme';
import { Card, Divider, ListRow, Screen, Section, Segmented, Text } from '@/src/ui';

/** ACC-01 settings hub. */
export default function Me() {
  const plus = useEntitlement((s) => s.plus);
  const inTrial = useEntitlement((s) => s.inTrial);
  const appearance = useSettings((s) => s.appearance);
  const set = useSettings((s) => s.set);
  const me = useSettings((s) => s.lastMe);
  const input = useSettings((s) => s.inputDefault);
  const goal = useSettings((s) => s.weeklyGoalDays);
  return (
    <Screen>
      <Text variant="display" style={{ paddingTop: space.lg }}>
        Me
      </Text>
      <Card style={{ marginTop: space.lg }} onPress={() => router.push('/settings/plan')} accessibilityLabel="Plan and purchases">
        <Text variant="label">Your plan</Text>
        <Text variant="title">{plus ? (inTrial ? 'Plus · free trial' : 'Plus') : 'Free'}</Text>
        <Text variant="caption">
          {plus ? `This month: ${me?.monthlySongs.used ?? 0} of ${me?.monthlySongs.limit ?? 30} songs` : me?.freeSongAvailable === false ? 'Free song used. Next song: $2.99 or Plus' : '1 free song of your own, all four levels'}
        </Text>
      </Card>
      <Section title="Playing">
        <ListRow icon="piano" title="Instrument and notation" subtitle={`${input === 'mic' ? 'Microphone' : input === 'midi' ? 'MIDI keyboard' : input === 'touch' ? 'On-screen keys' : 'Tap to move on'} · note names, fingering`} onPress={() => router.push('/settings/instrument')} />
        <Divider />
        <ListRow icon="mic" title="Sound check" subtitle="20 seconds, so Keyleaf hears your piano" onPress={() => router.push('/sound-check')} />
        <Divider />
        <ListRow icon="cable" title="Connect a keyboard" onPress={() => router.push('/midi')} />
        <Divider />
        <ListRow icon="calendar" title="Weekly goal and reminders" subtitle={goal ? `${goal} days a week` : 'Not set'} onPress={() => router.push('/settings/goal')} />
      </Section>
      <Section title="Account">
        <ListRow icon="gift" title="Plan and purchases" onPress={() => router.push('/settings/plan')} />
        <Divider />
        <ListRow icon="shield" title="Data and privacy" onPress={() => router.push('/settings/privacy')} />
        <Divider />
        <ListRow icon="trash" title="Recently deleted" onPress={() => router.push('/settings/deleted')} />
      </Section>
      <Section title="Help">
        <ListRow icon="question" title="Help and support" subtitle="We usually reply within a few hours" onPress={() => router.push('/settings/help')} />
        <Divider />
        <ListRow icon="info" title="Credits and licences" onPress={() => router.push('/settings/credits')} />
        <Divider />
        <ListRow icon="doc" title="Terms" onPress={() => WebBrowser.openBrowserAsync(config.termsUrl)} />
        <Divider />
        <ListRow icon="shield" title="Privacy policy" onPress={() => WebBrowser.openBrowserAsync(config.privacyUrl)} />
      </Section>
      <Section title="Appearance">
        <Segmented
          options={[
            { value: 'system', label: 'System' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
          value={appearance}
          onChange={(v) => set({ appearance: v })}
        />
      </Section>
      {isSandboxPurchases() && plus ? (
        <Section title="Sandbox">
          <ListRow icon="refresh" title="End sandbox Plus" subtitle="Debug builds and the web preview only" onPress={resetSandboxPlus} />
        </Section>
      ) : null}
      <View style={{ marginTop: space.xl }}>
        <Text variant="caption" center>
          {config.appName} {config.appVersion}
        </Text>
      </View>
    </Screen>
  );
}
