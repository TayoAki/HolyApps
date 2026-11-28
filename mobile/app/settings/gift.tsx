import { Share, View } from 'react-native';

import { space, useTheme } from '@/src/theme';
import { Button, Icon, Screen, Text, TopBar } from '@/src/ui';

/**
 * GRO-01 starting point: share an invite. Rewards (a free week for the friend, a free month for
 * the sender) need App Store offer codes or RevenueCat promotional entitlements; see the README.
 */
export default function Gift() {
  const { colors } = useTheme();
  const invite = () =>
    Share.share({
      message: 'I’ve been using Kept to keep Sunday’s sermon with me all week: notes, every verse, and review cards. Try it free: https://kept.app/invite',
    });
  return (
    <Screen padded={false}>
      <TopBar title="Share Kept" />
      <View style={{ paddingHorizontal: space.xl, gap: space.lg, alignItems: 'flex-start' }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="gift" size={30} color={colors.gold} />
        </View>
        <Text variant="display">Bring a friend into the week with you</Text>
        <Text muted>Share Kept with someone from your church or small group. They start with a free trial and can review the same sermon with you.</Text>
        <Button title="Share an invite" icon="share" onPress={invite} style={{ alignSelf: 'stretch' }} />
      </View>
    </Screen>
  );
}
