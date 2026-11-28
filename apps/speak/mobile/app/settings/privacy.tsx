import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { router } from 'expo-router';
import { Platform, Switch, View } from 'react-native';

import { api } from '@/src/api/client';
import { confirm } from '@/src/components/Sheets';
import { useQuery } from '@/src/db/client';
import { deleteAllConversations, deleteConversation, exportAll, listConversations, wipeAll } from '@/src/db/repo';
import { useT } from '@/src/i18n';
import { formatDate } from '@/src/lib/util';
import { useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Divider, Icon, IconButton, ListRow, Row, Screen, Section, Text, TopBar, toast } from '@/src/ui';

/**
 * ACC-04 Privacy & data: three plain statements, conversation history with delete, an
 * off-by-default "Help improve Pausa", a JSON export, and delete account and data.
 */
export default function Privacy() {
  const { colors } = useTheme();
  const t = useT();
  const s = useSettings();
  const { data: convs } = useQuery((db) => listConversations(db, 200), [], ['conversations']);

  const download = async () => {
    const json = await exportAll();
    if (Platform.OS === 'web') {
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pausa-data.json';
      a.click();
    } else {
      const f = new File(Paths.cache, 'pausa-data.json');
      f.write(json);
      await Sharing.shareAsync(f.uri, { mimeType: 'application/json' }).catch(() => {});
    }
    toast(t('priv.exported'));
  };

  const deleteAccount = () =>
    confirm({
      title: t('priv.deleteAccount'),
      message: t('priv.deleteConfirm'),
      confirmLabel: t('common.delete'),
      onConfirm: async () => {
        await api.deleteMe().catch(() => {});
        await wipeAll();
        const keep = { uiLanguage: s.uiLanguage, devPremium: s.devPremium };
        s.reset();
        s.set({ ...keep, uiChosen: true, trialConversationUsed: true });
        toast(t('priv.deleted'));
        router.replace('/onboarding');
      },
    });

  return (
    <Screen edges={['top', 'bottom']} padded={false}>
      <TopBar title={t('priv.title')} />
      <View style={{ paddingHorizontal: space.xl, paddingBottom: space.xl }}>
        <View style={{ gap: space.md }}>
          {(['priv.s1', 'priv.s2', 'priv.s3'] as const).map((k, i) => (
            <Row key={k} gap={space.md} style={{ alignItems: 'flex-start' }}>
              <Icon name={(['micOff', 'phrases', 'shield'] as const)[i]!} size={20} color={colors.accent} />
              <Text style={{ flex: 1 }}>{t(k)}</Text>
            </Row>
          ))}
        </View>
        <Section title={t('priv.history')} action={convs?.length ? <Text variant="caption" color={colors.danger} onPress={() => confirm({ title: t('priv.deleteAll'), message: t('priv.deleteAllConfirm'), confirmLabel: t('common.delete'), onConfirm: () => deleteAllConversations() })}>{t('priv.deleteAll')}</Text> : undefined}>
          {!convs?.length ? <Text muted>{t('priv.historyEmpty')}</Text> : null}
          {convs?.slice(0, 30).map((c) => (
            <Row key={c.id} gap={space.md}>
              <View style={{ flex: 1 }}>
                <Text onPress={() => router.push({ pathname: '/recap/[id]', params: { id: c.id } })}>{c.scenario.title}</Text>
                <Text variant="caption">{formatDate(c.startedAt, s.uiLanguage)}</Text>
              </View>
              <IconButton name="trash" label={t('common.delete')} onPress={() => deleteConversation(c.id)} color={colors.muted} />
            </Row>
          ))}
        </Section>
        <Section>
          <ListRow icon="sparkles" title={t('priv.improve')} subtitle={t('priv.improveSub')} chevron={false} right={<Switch value={s.helpImprove} onValueChange={(v) => s.set({ helpImprove: v })} />} />
          <Divider />
          <ListRow icon="download" title={t('priv.download')} onPress={download} />
          <Divider />
          <ListRow icon="trash" title={t('priv.deleteAccount')} destructive onPress={deleteAccount} />
        </Section>
      </View>
    </Screen>
  );
}
