import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import { confirm } from '@/src/components/Sheets';
import { fmtDay } from '@/src/lib/format';
import { manageSubscription } from '@/src/services/purchases';
import { refreshMe, signOut, useSession } from '@/src/store/session';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Card, Divider, ListRow, Sheet, Text, toast, TopBar } from '@/src/ui';

/** ACC-02: model training off by default, download, delete creations, delete account (App Review). */
export default function DataScreen() {
  const { colors } = useTheme();
  const me = useSession((s) => s.me);
  const [deleting, setDeleting] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar title="Data and privacy" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge, gap: space.md }}>
        <Card>
          <ListRow
            title="Use my creations to improve Proofreel"
            subtitle="Off unless you turn it on. Used only to compare models."
            chevron={false}
            right={
              <Switch trackColor={{ true: colors.free, false: colors.line }} thumbColor="#FFFFFF"
                value={!!me?.prefs.improveModel}
                accessibilityLabel="Use my creations to improve Proofreel"
                onValueChange={async (v) => {
                  try {
                    await api.updateMe({ improveModel: v });
                    await refreshMe();
                  } catch (e) {
                    toast(friendlyError(e));
                  }
                }}
              />
            }
          />
        </Card>
        <Card>
          <ListRow
            icon="download"
            title="Download my data"
            subtitle="Your creations and your full ledger"
            onPress={async () => {
              try {
                const r = await api.exportAccount();
                await WebBrowser.openBrowserAsync(r.url);
              } catch (e) {
                toast(friendlyError(e));
              }
            }}
          />
          <Divider />
          <ListRow
            icon="trash"
            title="Delete all creations"
            subtitle="Clips, images and previews. Your seconds stay."
            destructive
            onPress={() =>
              confirm({
                title: 'Delete all creations?',
                message: 'This removes every clip, image and preview now. Your seconds and plan stay.',
                confirmLabel: 'Delete all',
                onConfirm: async () => {
                  try {
                    const r = await api.deleteAllCreations();
                    toast(`Deleted ${r.deleted} clips and everything else you made.`);
                  } catch (e) {
                    toast(friendlyError(e));
                  }
                },
              })
            }
          />
          <Divider />
          <ListRow icon="trash" title="Delete account" destructive onPress={() => setDeleting(true)} testID="delete-account" />
        </Card>
        <Text variant="caption">Proofreel has no ad or tracking SDKs. Your photos are sent to our server and the AI provider only when you use them.</Text>
      </ScrollView>

      <Sheet visible={deleting} onClose={() => setDeleting(false)} title="Delete your account">
        <Text>Your clips and unused seconds are deleted. This can't be undone.</Text>
        {me?.plan !== 'free' ? (
          <View style={{ gap: space.sm }}>
            <Text variant="bodyStrong">Cancel your {me?.plan === 'pro' ? 'Pro' : 'Plus'} subscription in Apple's settings to stop billing.</Text>
            <Button title="Open subscription settings" variant="secondary" onPress={() => void manageSubscription()} />
          </View>
        ) : null}
        <Text variant="caption">Type DELETE to confirm.</Text>
        <TextInput value={typed} onChangeText={setTyped} autoCapitalize="characters" placeholder="DELETE" placeholderTextColor={colors.faint} style={[styles.input, { color: colors.ink, borderColor: colors.line }]} testID="delete-confirm" />
        <Button
          title="Delete account"
          variant="danger"
          disabled={typed.trim() !== 'DELETE'}
          loading={busy}
          onPress={async () => {
            setBusy(true);
            try {
              const r = await api.deleteAccount();
              setDeleting(false);
              toast(`Deletion scheduled. Done by ${fmtDay(r.scheduledFor)}.`);
              await signOut();
              router.replace('/');
            } catch (e) {
              toast(friendlyError(e));
            }
            setBusy(false);
          }}
        />
      </Sheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md, fontSize: 17 },
});
