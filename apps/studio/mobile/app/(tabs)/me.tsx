import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ScrollView, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { confirm } from '@/src/components/Sheets';
import { PlanCard } from '@/src/components/PlanCard';
import { config } from '@/src/config';
import { fmtDateTime, plural } from '@/src/lib/format';
import { enablePush, pushSupported } from '@/src/services/notifications';
import { signOut, useSession } from '@/src/store/session';
import { useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Button, Card, Divider, ListRow, Row, Section, Segmented, Text, toast } from '@/src/ui';

const PROVIDER = { apple: 'Apple', google: 'Google', email: 'email' } as const;

/** ACC-01: account, seconds and plan, notifications, data, help. Cancel is two taps away. */
export default function MeScreen() {
  const { colors } = useTheme();
  const me = useSession((s) => s.me);
  const settings = useSettings();

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge }}>
        <Text variant="title" style={{ paddingVertical: space.sm }}>
          Me
        </Text>

        {me?.hold ? (
          <Card tone="danger" onPress={() => router.push('/hold')}>
            <Text variant="bodyStrong">Creating is paused until {fmtDateTime(me.hold.until)}</Text>
            <Text variant="caption" color={colors.ink}>
              {me.hold.reason}
            </Text>
          </Card>
        ) : null}

        <Card testID="account-card">
          {me?.signedIn ? (
            <>
              <Text variant="bodyStrong">Signed in with {PROVIDER[me.identity?.provider ?? 'email']}</Text>
              {me.identity?.email ? <Text variant="caption">{me.identity.email}</Text> : null}
              <Text variant="caption">Your clips and seconds are on every device where you sign in.</Text>
            </>
          ) : (
            <>
              <Text variant="bodyStrong">Not signed in</Text>
              <Text variant="caption">Your clips are only on this phone.</Text>
              <Button title="Sign in to sync" size="md" variant="ink" onPress={() => router.push('/signin')} testID="me-signin" />
            </>
          )}
        </Card>

        <Section title="Seconds and plan">
          <Card onPress={() => router.push('/seconds')} accessibilityLabel="Seconds and ledger" testID="me-seconds">
            <Row style={{ justifyContent: 'space-between' }}>
              <View>
                <Text variant="display">{me?.balance.seconds ?? '–'} s</Text>
                <Text variant="caption">
                  {me ? `${me.balance.freeSecondsToday} free today · ${me.balance.planSeconds} plan · ${me.balance.purchasedSeconds} bought` : 'Loading…'}
                </Text>
              </View>
              <Text variant="captionStrong">Ledger ›</Text>
            </Row>
            <Text variant="caption">{plural(me?.balance.previews ?? 0, 'preview')} · {plural(me?.balance.missRefundsLeft ?? 0, 'miss refund')} left</Text>
          </Card>
          <PlanCard />
        </Section>

        <Section title="Settings">
          <ListRow
            icon="bell"
            title="Notifications"
            subtitle={pushSupported() ? 'When a clip is ready' : 'Available in the iPhone and Android app'}
            chevron={false}
            right={
              <Switch trackColor={{ true: colors.free, false: colors.line }} thumbColor="#FFFFFF"
                value={settings.notifyEnabled}
                disabled={!pushSupported()}
                accessibilityLabel="Notifications"
                onValueChange={async (v) => {
                  if (!v) return settings.set({ notifyEnabled: false });
                  const r = await enablePush();
                  settings.set({ notifyEnabled: r === 'granted', notifyAsked: true });
                  if (r === 'denied') toast('Turn on notifications for Proofreel in Settings.');
                }}
              />
            }
          />
          <Divider />
          <View style={{ paddingVertical: space.md, gap: space.sm }}>
            <Text>Appearance</Text>
            <Segmented
              options={[
                { value: 'system', label: 'System' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
              value={settings.appearance}
              onChange={(v) => settings.set({ appearance: v })}
            />
          </View>
          <Divider />
          <ListRow icon="data" title="Data and privacy" subtitle="Download, delete, model training" onPress={() => router.push('/settings/data')} />
          <Divider />
          <ListRow icon="question" title="Help" subtitle="How previews and refunds work, contact us" onPress={() => router.push('/settings/help')} />
          <Divider />
          <ListRow icon="shield" title="Account status" onPress={() => router.push('/hold')} />
        </Section>

        <Section>
          <ListRow title="Terms" onPress={() => WebBrowser.openBrowserAsync(config.termsUrl)} />
          <Divider />
          <ListRow title="Privacy" onPress={() => WebBrowser.openBrowserAsync(config.privacyUrl)} />
          {me?.signedIn ? (
            <>
              <Divider />
              <ListRow
                icon="logout"
                title="Sign out"
                destructive
                onPress={() =>
                  confirm({ title: 'Sign out?', message: 'Your clips and seconds stay in your account. This phone starts fresh.', confirmLabel: 'Sign out', onConfirm: () => void signOut() })
                }
              />
            </>
          ) : null}
          {__DEV__ ? (
            <>
              <Divider />
              <ListRow title="Replay onboarding (debug)" onPress={() => { settings.set({ onboardingDone: false }); router.replace('/onboarding'); }} />
            </>
          ) : null}
        </Section>
        <Text variant="caption" center style={{ marginTop: space.xl }}>
          {config.appName} {Constants.expoConfig?.version ?? ''} · {me?.userId.slice(-6) ?? ''}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
