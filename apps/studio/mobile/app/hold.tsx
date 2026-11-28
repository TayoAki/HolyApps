import { router } from 'expo-router';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fmtDateTime } from '@/src/lib/format';
import { useSession } from '@/src/store/session';
import { space, useTheme } from '@/src/theme';
import { Button, Card, Icon, Row, Text, TopBar } from '@/src/ui';

/** SAFE-02: an account-level hold says why, until when, and what still works. Never removes seconds. */
export default function Hold() {
  const { colors } = useTheme();
  const me = useSession((s) => s.me);
  const hold = me?.hold;
  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar title="Account status" />
      <View style={{ padding: space.xl, gap: space.lg }}>
        {hold ? (
          <>
            <Text variant="display">Creating is paused until {fmtDateTime(hold.until)}</Text>
            <Card tone="danger">
              <Text>{hold.reason}</Text>
            </Card>
            <View style={{ gap: space.sm }}>
              <Text variant="label">Still works</Text>
              {['Your library and every clip in it', 'Saving and sharing what you made', `Your ${me?.balance.seconds ?? 0} seconds: a hold never removes them`].map((t) => (
                <Row key={t} gap={space.sm}>
                  <Icon name="check" size={14} color={colors.free} />
                  <Text style={{ flex: 1 }}>{t}</Text>
                </Row>
              ))}
            </View>
            <Button title="Contact us" variant="ink" onPress={() => router.push('/settings/help?contact=1')} />
            <Text variant="caption">We reply within 48 hours.</Text>
          </>
        ) : (
          <>
            <Text variant="display">All good</Text>
            <Text muted>Nothing is paused on your account.</Text>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}
