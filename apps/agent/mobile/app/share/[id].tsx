import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import type { FileResponse } from '@/src/api/contract';
import { useT } from '@/src/i18n';
import { shareName } from '@/src/lib/format';
import { shareFile } from '@/src/services/share';
import { space, useTheme } from '@/src/theme';
import { Button, Chip, Row, Text, TopBar, toast } from '@/src/ui';
import { OptionRow } from '@/src/ui/sheet';

type Format = { key: string; label: string; url: string; mime: string; name: string };

/** OUT-06: format choice, "Share a link instead", "Save to Files", then the system share sheet. */
export default function ShareSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { t } = useT();
  const [file, setFile] = useState<FileResponse | null>(null);
  const [fmt, setFmt] = useState<string>('');
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    api
      .file(id)
      .then((f) => {
        setFile(f);
        setFmt(f.file.kind);
      })
      .catch((e) => toast(friendlyError(e)));
  }, [id]);

  const formats: Format[] = [];
  if (file) {
    const f = file.file;
    const name = shareName(f.name, f.createdAt);
    formats.push({ key: f.kind, label: f.kind.toUpperCase(), url: file.url, mime: f.mime, name });
    if (file.csvUrl && f.kind === 'xlsx') formats.push({ key: 'csv', label: 'CSV', url: file.csvUrl, mime: 'text/csv', name: name.replace(/\.xlsx$/i, '.csv') });
    if (file.pdfUrl && f.kind !== 'pdf') formats.push({ key: 'pdf', label: 'PDF', url: file.pdfUrl, mime: 'application/pdf', name: name.replace(/\.[a-z]+$/i, '.pdf') });
  }
  const chosen = formats.find((x) => x.key === fmt) ?? formats[0];

  const share = async () => {
    if (!chosen) return;
    setBusy('share');
    try {
      const r = await shareFile(chosen.url, chosen.name, chosen.mime);
      if (r === 'downloaded') toast(t('share.downloaded'));
      router.back();
    } catch (e) {
      toast(friendlyError(e));
    } finally {
      setBusy(null);
    }
  };

  const link = async () => {
    if (!file) return;
    setBusy('link');
    try {
      const { url } = await api.link(file.file.id);
      await Clipboard.setStringAsync(url);
      toast(t('share.linkCopied'));
      if (Platform.OS !== 'web') await Share.share({ message: url, url });
    } catch (e) {
      toast(friendlyError(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <TopBar close title={file ? t('share.title', { name: file.file.name }) : t('common.share')} />
      <View style={{ flex: 1, paddingHorizontal: space.xl, gap: space.lg, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        {formats.length > 1 ? (
          <View style={{ gap: space.sm }}>
            <Text variant="label">{t('share.format')}</Text>
            <Row>
              {formats.map((x) => (
                <Chip key={x.key} label={x.label} selected={x.key === chosen?.key} onPress={() => setFmt(x.key)} />
              ))}
            </Row>
          </View>
        ) : null}
        <Text variant="caption">{chosen?.name}</Text>
        <OptionRow icon="link" title={t('share.linkInstead')} subtitle={t('share.linkSub')} onPress={link} right={busy === 'link' ? <Text variant="caption">…</Text> : undefined} />
        <OptionRow icon="download" title={t('share.saveToFiles')} subtitle={t('share.saveSub')} onPress={share} />
      </View>
      <View style={{ paddingHorizontal: space.xl, paddingBottom: space.sm, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        <Button title={t('share.shareFile')} icon="share" onPress={share} loading={busy === 'share'} disabled={!chosen} />
      </View>
    </SafeAreaView>
  );
}
