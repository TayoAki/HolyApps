import { VoiceSettings } from '@/src/components/talk/VoiceSettings';
import { View } from 'react-native';
import { space } from '@/src/theme';
import { useT } from '@/src/i18n';
import { Screen, TopBar } from '@/src/ui';

/** TALK-09 Voice & speed, from Me (the same controls as the conversation's gear). */
export default function VoiceScreen() {
  const t = useT();
  return (
    <Screen edges={['top', 'bottom']} padded={false}>
      <TopBar title={t('voice.title')} />
      <View style={{ paddingHorizontal: space.xl, paddingBottom: space.xl }}>
        <VoiceSettings />
      </View>
    </Screen>
  );
}
