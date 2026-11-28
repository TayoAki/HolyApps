import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import type { FileRef } from '@/src/api/contract';
import { FileBadge } from '@/src/components/bits';
import { confirm } from '@/src/components/Sheets';
import { useT } from '@/src/i18n';
import { bytes, relative } from '@/src/lib/format';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Chip, EmptyState, Icon, Row, Text, toast } from '@/src/ui';
import { SearchField } from '@/src/ui/sheet';

const KINDS = ['all', 'pdf', 'word', 'excel', 'slides', 'images', 'uploads'] as const;

/** TASK-02: every file a task made or you attached, by type, searchable, with a select mode. */
export default function Files() {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const [kind, setKind] = useState<(typeof KINDS)[number]>('all');
  const [sort, setSort] = useState<'recent' | 'name'>('recent');
  const [q, setQ] = useState('');
  const [items, setItems] = useState<FileRef[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  const load = useCallback(async () => {
    try {
      const r = await api.files({ kind: kind === 'word' ? 'word' : kind, sort, ...(q.trim() ? { q: q.trim() } : {}) });
      setItems(r.items);
      setError(null);
    } catch (e) {
      setError(friendlyError(e));
    }
  }, [kind, sort, q]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const del = () =>
    confirm({
      title: t('files.deleteTitle', { n: selected.length }),
      message: t('files.deleteBody'),
      confirmLabel: t('common.delete'),
      onConfirm: async () => {
        await Promise.all(selected.map((id) => api.deleteFile(id).catch(() => {})));
        setSelected([]);
        setSelecting(false);
        void load();
      },
    });
  const revoke = async () => {
    await Promise.all(selected.map((id) => api.revokeLink(id).catch(() => {})));
    toast(t('files.revoked'));
    setSelected([]);
    setSelecting(false);
    void load();
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingHorizontal: space.xl, gap: space.md, paddingTop: space.md, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="title">{t('files.title')}</Text>
          <Text variant="captionStrong" color={colors.accent} onPress={() => (setSelecting(!selecting), setSelected([]))} accessibilityRole="button">
            {selecting ? t('common.cancel') : t('files.select')}
          </Text>
        </Row>
        <SearchField value={q} onChangeText={setQ} placeholder={t('files.search')} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {KINDS.map((k) => (
            <Chip key={k} label={t(`files.${k}`)} selected={kind === k} onPress={() => setKind(k)} />
          ))}
        </ScrollView>
        <Row>
          {(['recent', 'name'] as const).map((s) => (
            <Text key={s} variant="captionStrong" color={sort === s ? colors.ink : colors.faint} onPress={() => setSort(s)} accessibilityRole="button">
              {t(`files.${s}`)}
            </Text>
          ))}
        </Row>
      </View>
      {items === null && !error ? (
        <ActivityIndicator style={{ marginTop: space.xxl }} />
      ) : error && !items ? (
        <EmptyState icon="cloud" title={t('common.error')} body={error} actions={<Button title={t('common.tryAgain')} variant="secondary" onPress={load} />} />
      ) : (
        <FlatList
          data={items ?? []}
          keyExtractor={(f) => f.id}
          contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: 140, maxWidth: 680, width: '100%', alignSelf: 'center' }}
          ListEmptyComponent={<EmptyState icon="folder" title={t('files.empty')} body={t('files.emptyBody')} />}
          renderItem={({ item: f }) => {
            const on = selected.includes(f.id);
            return (
              <Pressable accessibilityRole="button" onPress={() => (selecting ? toggle(f.id) : router.push({ pathname: '/file/[id]', params: { id: f.id } }))} onLongPress={() => (setSelecting(true), toggle(f.id))} style={({ pressed }) => [styles.row, { borderBottomColor: colors.line, opacity: pressed ? 0.7 : 1 }]}>
                {selecting ? <Icon name={on ? 'checkCircle' : 'circle'} size={20} color={on ? colors.accent : colors.faint} /> : null}
                {f.kind === 'image' && f.previewUrl ? <Image source={{ uri: f.previewUrl }} style={styles.thumb} contentFit="cover" /> : <FileBadge kind={f.kind} size={32} />}
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {f.name}
                  </Text>
                  <Text variant="caption" numberOfLines={1}>
                    {f.origin === 'upload' ? t('files.uploaded') : f.taskTitle ? t('files.fromTask', { task: f.taskTitle }) : ''} · {relative(f.createdAt, locale)} · {bytes(f.size)}
                  </Text>
                </View>
                {f.linkActive ? <Icon name="link" size={14} color={colors.accent} accessibilityLabel={t('files.linkOn')} /> : null}
              </Pressable>
            );
          }}
        />
      )}
      {selecting && selected.length ? (
        <Row style={[styles.actions, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Text variant="captionStrong" style={{ flex: 1 }}>
            {t('files.selected', { n: selected.length })}
          </Text>
          <Button title={t('files.revoke')} size="md" variant="secondary" onPress={revoke} />
          <Button title={t('common.delete')} size="md" variant="danger" onPress={del} />
        </Row>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  thumb: { width: 32, height: 38, borderRadius: 6 },
  actions: { position: 'absolute', left: space.lg, right: space.lg, bottom: space.lg, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.md, gap: space.sm },
});
