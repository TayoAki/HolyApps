import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import type { InspirationItem, LibraryFilter, LibraryItem } from '@/src/api/contract';
import { confirm } from '@/src/components/Sheets';
import { cache } from '@/src/lib/storage';
import { saveToPhotos } from '@/src/services/media';
import { useSession } from '@/src/store/session';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Button, Chip, EmptyState, Icon, IconButton, Row, Text, toast } from '@/src/ui';

const FILTERS: { id: LibraryFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'video', label: 'Videos' },
  { id: 'image', label: 'Images' },
  { id: 'poster', label: 'Posters' },
  { id: 'favorite', label: 'Favorites' },
];

/** LIB-01: everything you made, newest first, kept until you delete it, on every device. */
export default function LibraryScreen() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const offline = useSession((s) => s.offline);
  const running = useSession((s) => s.running);
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [q, setQ] = useState('');
  const [items, setItems] = useState<LibraryItem[] | null>(cache.get<LibraryItem[]>('library'));
  const [cursor, setCursor] = useState<string | undefined>();
  const [fromCache, setFromCache] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [examples, setExamples] = useState<InspirationItem[]>([]);

  const load = useCallback(
    async (f = filter, query = q) => {
      try {
        const page = await api.library({ filter: f, ...(query.trim() ? { q: query.trim() } : {}) });
        setItems(page.items);
        setCursor(page.nextCursor);
        setFromCache(false);
        if (f === 'all' && !query.trim()) cache.set('library', page.items);
        if (!page.items.length && f === 'all') api.inspiration().then((r) => setExamples(r.items.filter((i) => i.mode === 'video').slice(0, 3))).catch(() => {});
      } catch {
        setFromCache(true);
      }
    },
    [filter, q],
  );

  const runningKey = Object.keys(running).join(',');
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load, runningKey]),
  );

  const cols = 3;
  const gap = 4;
  const tile = (Math.min(width, 700) - space.lg * 2 - gap * (cols - 1)) / cols;

  const open = (it: LibraryItem) => {
    if (selecting) {
      const next = new Set(selected);
      next.has(it.id) ? next.delete(it.id) : next.add(it.id);
      setSelected(next);
      return;
    }
    if (filter === 'deleted') return;
    // Group by idea: an idea opens with its previews, takes and kept clip (LIB-01 step 3).
    if (it.ideaId) router.push(`/idea/${it.ideaId}`);
    else if (it.kind === 'video') router.push(`/render/${it.id}`);
    else router.push(`/image/${it.id}`);
  };

  const bulk = async (action: 'save' | 'favorite' | 'delete' | 'restore') => {
    const chosen = (items ?? []).filter((i) => selected.has(i.id));
    if (!chosen.length) return;
    try {
      if (action === 'delete') {
        confirm({
          title: `Delete ${chosen.length} item${chosen.length === 1 ? '' : 's'}?`,
          message: 'They stay in Recently deleted for 30 days.',
          confirmLabel: 'Delete',
          onConfirm: async () => {
            await Promise.all(chosen.map((i) => api.deleteItem(i.id)));
            setSelected(new Set());
            setSelecting(false);
            void load();
          },
        });
        return;
      }
      if (action === 'restore') await Promise.all(chosen.map((i) => api.restoreItem(i.id)));
      if (action === 'favorite') await Promise.all(chosen.map((i) => api.favorite(i.id, !chosen.every((c) => c.favorite))));
      if (action === 'save') {
        for (const i of chosen) {
          if (i.kind === 'video') {
            const s = await api.renderStatus(i.id);
            if (s.exportUrl) {
              await api.keep(i.id, 'save');
              await saveToPhotos(s.exportUrl, i.id, 'video');
            }
          } else if (i.mediaUrl) await saveToPhotos(i.mediaUrl, i.id, 'image');
        }
        toast(`Saved ${chosen.length}.`);
      }
      setSelected(new Set());
      setSelecting(false);
      void load();
    } catch (e) {
      toast(friendlyError(e));
    }
  };

  const empty =
    items && !items.length ? (
      filter === 'favorite' ? (
        <EmptyState icon="heart" title="No favorites yet" body="Tap the heart on anything you love." />
      ) : filter === 'deleted' ? (
        <EmptyState icon="trash" title="Nothing deleted" body="Deleted items wait here for 30 days." />
      ) : q.trim() ? (
        <EmptyState icon="search" title="No matches" body={`Nothing you made mentions “${q.trim()}”.`} />
      ) : (
        <View style={{ gap: space.lg, paddingTop: space.xl }} testID="library-empty">
          <Row gap={space.sm} style={{ justifyContent: 'center' }}>
            {(examples.length ? examples : []).map((e) => (
              <View key={e.id} style={[styles.exThumb, { backgroundColor: colors.surface2 }]}>
                <Image source={{ uri: e.posterUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />
              </View>
            ))}
          </Row>
          <EmptyState icon="video" title="Make your first clip" body="Previews are free. You only spend seconds on the one you pick." actions={<Button title="Start" onPress={() => router.navigate('/')} />} />
        </View>
      )
    ) : null;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.xl, paddingVertical: space.sm }}>
        <Text variant="title">{filter === 'deleted' ? 'Recently deleted' : 'Library'}</Text>
        <Row gap={space.xs}>
          {filter === 'deleted' ? <Chip label="Done" onPress={() => { setFilter('all'); void load('all'); }} /> : null}
          <Chip label={selecting ? 'Cancel' : 'Select'} onPress={() => { setSelecting(!selecting); setSelected(new Set()); }} />
        </Row>
      </Row>
      {filter !== 'deleted' ? (
        <>
          <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Icon name="search" size={15} color={colors.muted} />
            <TextInput value={q} onChangeText={setQ} onSubmitEditing={() => load(filter, q)} returnKeyType="search" placeholder="Search by prompt" placeholderTextColor={colors.faint} style={{ flex: 1, color: colors.ink, fontSize: 15, paddingVertical: 8 }} accessibilityLabel="Search by prompt" />
            {q ? <IconButton name="close" label="Clear search" size={14} onPress={() => { setQ(''); void load(filter, ''); }} /> : null}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.xl, gap: space.xs, paddingVertical: space.sm }} style={{ flexGrow: 0 }}>
            {FILTERS.map((f) => (
              <Chip key={f.id} label={f.label} selected={filter === f.id} onPress={() => { setFilter(f.id); void load(f.id); }} />
            ))}
          </ScrollView>
        </>
      ) : null}
      {fromCache || offline ? (
        <Row gap={space.sm} style={{ paddingHorizontal: space.xl, paddingBottom: space.xs }}>
          <Icon name="offline" size={13} color={colors.muted} />
          <Text variant="caption">Showing what's on this phone</Text>
        </Row>
      ) : null}
      {items === null ? (
        <ActivityIndicator style={{ marginTop: space.xxl }} />
      ) : (
        <FlatList
          data={items}
          key={cols}
          numColumns={cols}
          keyExtractor={(i) => i.id}
          columnWrapperStyle={{ gap }}
          contentContainerStyle={{ paddingHorizontal: space.lg, gap, paddingBottom: 120 }}
          ListEmptyComponent={empty ?? undefined}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
          onEndReached={async () => {
            if (!cursor) return;
            const page = await api.library({ filter, cursor, ...(q.trim() ? { q: q.trim() } : {}) }).catch(() => null);
            if (page) {
              setItems([...(items ?? []), ...page.items]);
              setCursor(page.nextCursor);
            }
          }}
          ListFooterComponent={
            filter === 'all' && items.length ? (
              <Text variant="captionStrong" center style={{ paddingVertical: space.xl }} accessibilityRole="button" onPress={() => { setFilter('deleted'); void load('deleted'); }}>
                Recently deleted
              </Text>
            ) : undefined
          }
          renderItem={({ item }) => <Tile it={item} size={tile} onPress={() => open(item)} selected={selected.has(item.id)} selecting={selecting} />}
        />
      )}
      {selecting ? (
        <View style={[styles.bulk, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Text variant="captionStrong">{selected.size} selected</Text>
          <Row gap={space.xs}>
            {filter === 'deleted' ? (
              <Button title="Restore" size="md" variant="ink" onPress={() => bulk('restore')} disabled={!selected.size} />
            ) : (
              <>
                <IconButton name="save" label="Save" onPress={() => bulk('save')} />
                <IconButton name="heart" label="Favorite" onPress={() => bulk('favorite')} />
                <IconButton name="trash" label="Delete" color={colors.danger} onPress={() => bulk('delete')} />
              </>
            )}
          </Row>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

function Tile({ it, size, onPress, selected, selecting }: { it: LibraryItem; size: number; onPress: () => void; selected: boolean; selecting: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={`lib-${it.kind}-${it.status}`}
      accessibilityRole="button"
      accessibilityLabel={`${it.kind}, ${it.status}: ${it.prompt}`}
      onPress={onPress}
      style={[styles.tile, { width: size, height: size * 1.4, backgroundColor: colors.surface2, borderColor: selected ? colors.accent : 'transparent' }]}>
      {it.thumbUrl ? <Image source={{ uri: it.thumbUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={120} /> : null}
      {it.status === 'rendering' ? (
        <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: colors.scrim }]}>
          <ActivityIndicator color={colors.onMedia} />
          <Text variant="captionStrong" color={colors.onMedia}>
            {it.kind === 'previews' ? 'Previews' : `Rendering${it.progress ? ` ${Math.round(it.progress * 100)}%` : ''}`}
          </Text>
        </View>
      ) : null}
      <View style={styles.topLeft}>
        {it.status === 'refunded' ? <Badge label="Refunded" tone="free" /> : it.status === 'failed' ? <Badge label="Failed" tone="danger" /> : it.kind === 'previews' ? <Badge label="Previews" tone="media" /> : it.kind === 'poster' ? <Badge label="Poster" tone="media" /> : null}
      </View>
      {it.kind === 'video' && it.status !== 'rendering' ? (
        <View style={[styles.duration, { backgroundColor: colors.scrim }]}>
          <Text variant="captionStrong" color={colors.onMedia} style={{ fontSize: 11 }}>
            0:{String(it.durationS ?? 0).padStart(2, '0')}
          </Text>
        </View>
      ) : null}
      {it.favorite ? (
        <View style={styles.heart}>
          <Icon name="heartFill" size={14} color={colors.onMedia} />
        </View>
      ) : null}
      {selecting ? (
        <View style={[styles.selectDot, { backgroundColor: selected ? colors.accent : colors.scrim, borderColor: colors.onMedia }]}>{selected ? <Icon name="check" size={12} color={colors.onAccent} /> : null}</View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginHorizontal: space.xl, paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth },
  tile: { borderRadius: radius.sm, overflow: 'hidden', borderWidth: 2 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 6 },
  topLeft: { position: 'absolute', top: 5, left: 5, right: 5 },
  duration: { position: 'absolute', bottom: 5, right: 5, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  heart: { position: 'absolute', bottom: 6, left: 6 },
  selectDot: { position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  exThumb: { width: 90, height: 150, borderRadius: radius.md, overflow: 'hidden' },
  bulk: { position: 'absolute', left: space.lg, right: space.lg, bottom: space.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
});
