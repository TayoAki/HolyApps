import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import type { ReferralResponse } from '@/src/api/contract';
import { useT } from '@/src/i18n';
import { refreshMe } from '@/src/services/account';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Icon, Row, Text, TopBar, toast } from '@/src/ui';
import { Field } from '@/src/ui/sheet';

/** GRO-01: "Give 200 credits, get 200 credits", a link to copy or share, the count, the terms. */
export default function Invite() {
  const { colors } = useTheme();
  const { t } = useT();
  const [ref, setRef] = useState<ReferralResponse | null>(null);
  const [code, setCode] = useState('');
  useEffect(() => {
    api.referrals().then(setRef).catch((e) => toast(friendlyError(e)));
  }, []);
  const message = ref ? t('invite.message', { link: ref.link }) : '';
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <TopBar title={t('invite.title')} />
      <View style={{ paddingHorizontal: space.xl, gap: space.lg, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        <View style={[styles.hero, { backgroundColor: colors.accentSoft }]}>
          <Icon name="gift" size={28} color={colors.accent} />
          <Text variant="title">{t('invite.headline')}</Text>
          <Text muted>{t('invite.body')}</Text>
        </View>
        {ref ? (
          <>
            <Row style={[styles.link, { backgroundColor: colors.surface, borderColor: colors.line }]}>
              <Text style={{ flex: 1 }} numberOfLines={1} selectable>
                {ref.link}
              </Text>
            </Row>
            <Row>
              <Button title={t('common.copy')} icon="copy" variant="secondary" style={{ flex: 1 }} onPress={() => Clipboard.setStringAsync(ref.link).then(() => toast(t('invite.copied')))} />
              <Button
                title={t('common.share')}
                icon="share"
                style={{ flex: 1 }}
                onPress={() => (Platform.OS === 'web' ? Clipboard.setStringAsync(message).then(() => toast(t('invite.copied'))) : Share.share({ message }))}
              />
            </Row>
            <Text variant="bodyStrong">{t('invite.count', { n: ref.invited - ref.pending, c: ref.earned })}</Text>
            {ref.pending ? <Text variant="caption">{t('invite.pending', { n: ref.pending })}</Text> : null}
            <Text variant="caption">{t('invite.terms')}</Text>
          </>
        ) : null}
        <View style={{ gap: space.sm, marginTop: space.md }}>
          <Text variant="label">{t('invite.haveCode')}</Text>
          <Row>
            <Field value={code} onChangeText={setCode} placeholder="ABC2345" autoCapitalize="characters" style={{ flex: 1, minWidth: 0, width: 0 }} />
            <Button
              title={t('invite.redeem')}
              size="md"
              disabled={code.trim().length < 3}
              onPress={async () => {
                try {
                  const r = await api.redeem(code.trim());
                  toast(r.message);
                  if (r.credited) {
                    setCode('');
                    void refreshMe();
                  }
                } catch (e) {
                  toast(friendlyError(e));
                }
              }}
            />
          </Row>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.xl, padding: space.xl, gap: space.sm },
  link: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md },
});
