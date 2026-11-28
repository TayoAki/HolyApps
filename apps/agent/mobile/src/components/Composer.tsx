import { Image } from 'expo-image';
import { router } from 'expo-router';
import { type ComponentRef, useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import type { Mode } from '@/src/api/contract';
import { FileBadge } from '@/src/components/bits';
import { useT } from '@/src/i18n';
import { bytes, clock, MODE_COST } from '@/src/lib/format';
import { openSystemSettings } from '@/src/services/notifications';
import { pickFiles, pickPhotos, takePhoto } from '@/src/services/pickers';
import { useVoice } from '@/src/services/voice';
import { useComposer } from '@/src/store/composer';
import { useSession } from '@/src/store/session';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Button, Icon, IconButton, Row, Text, toast } from '@/src/ui';
import { Field, OptionRow, Sheet } from '@/src/ui/sheet';

/**
 * ASK-01 composer: a multi-line field, + (ASK-02), mic (ASK-03), the mode pill (ASK-04) and a
 * send arrow that becomes "Plan" once there is something to plan. Attachments upload as chips.
 */
export function Composer({ onFocusChange }: { onFocusChange?: (focused: boolean) => void }) {
  const { colors } = useTheme();
  const { t } = useT();
  const c = useComposer();
  const [attachOpen, setAttachOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  // RN web doesn't grow a multiline input by itself: follow its content height (native grows already).
  const [webH, setWebH] = useState(64);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const onText = useCallback((text: string) => {
    const cur = useComposer.getState().prompt;
    useComposer.getState().setPrompt(cur ? `${cur.trimEnd()} ${text}` : text);
    input.current?.focus();
  }, []);
  const voice = useVoice(onText, (msg) => toast(msg));
  const has = c.ready();
  const placeholder = c.attachments.length || c.links.length ? t('home.placeholderFiles') : t('home.placeholder');

  const plan = () => {
    if (!has) return;
    router.push('/plan');
  };

  if (voice.state === 'recording' || voice.state === 'transcribing') {
    return (
      <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.accent }]}>
        <Row style={{ paddingVertical: space.sm }}>
          <IconButton name="close" label={t('voice.cancel')} onPress={() => voice.stop(false)} filled />
          <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            {voice.state === 'recording' ? (
              <>
                <Waveform level={voice.metering} />
                <Text variant="caption">
                  {t('voice.listening')} {clock(voice.durationMs)}
                </Text>
              </>
            ) : (
              <Row>
                <ActivityIndicator color={colors.accent} />
                <Text variant="caption">{t('voice.transcribing')}</Text>
              </Row>
            )}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t('voice.stop')} onPress={() => voice.stop(true)} disabled={voice.state !== 'recording'} style={[styles.send, { backgroundColor: colors.accent }]}>
            <Icon name="check" size={18} color={colors.onAccent} />
          </Pressable>
        </Row>
      </View>
    );
  }

  return (
    <View style={[styles.box, { backgroundColor: colors.surface, borderColor: focused ? colors.ink : colors.line }]}>
      {c.templateTitle ? (
        <Row style={{ paddingTop: space.sm }}>
          <View style={[styles.tplChip, { backgroundColor: colors.accentSoft }]}>
            <Icon name="sparkles" size={12} color={colors.accent} />
            <Text variant="captionStrong" color={colors.accent} numberOfLines={1}>
              {c.templateTitle}
              {c.useSample ? ` · ${t('templates.useSample')}` : ''}
            </Text>
            <Pressable onPress={c.clearTemplate} hitSlop={8} accessibilityLabel={t('common.close')}>
              <Icon name="close" size={11} color={colors.accent} />
            </Pressable>
          </View>
        </Row>
      ) : null}
      {c.attachments.length || c.links.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingTop: space.md }}>
          {c.attachments.map((a) => (
            <Pressable
              key={a.localId}
              onPress={() => a.status === 'error' && c.retry(a.localId)}
              accessibilityLabel={a.name}
              style={[styles.chip, { backgroundColor: colors.bg, borderColor: a.status === 'error' ? colors.danger : colors.line }]}>
              {a.previewUri ? <Image source={{ uri: a.previewUri }} style={styles.thumb} contentFit="cover" /> : <FileBadge kind={a.kind === 'link' ? 'upload' : a.kind} size={22} />}
              <View style={{ maxWidth: 120 }}>
                <Text variant="caption" color={colors.ink} numberOfLines={1}>
                  {a.name}
                </Text>
                <Text variant="caption" color={a.status === 'error' ? colors.danger : colors.muted} numberOfLines={1} style={{ fontSize: 11 }}>
                  {a.status === 'error' ? t('attach.failed') : a.status === 'uploading' ? `${Math.round(a.progress * 100)}%` : a.size ? bytes(a.size) : ''}
                </Text>
              </View>
              {a.status === 'uploading' ? <ActivityIndicator size="small" color={colors.accent} /> : null}
              <Pressable onPress={() => c.remove(a.localId)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('home.removeAttachment', { name: a.name })} style={[styles.x, { backgroundColor: colors.surface2 }]}>
                <Icon name="close" size={10} color={colors.muted} />
              </Pressable>
            </Pressable>
          ))}
          {c.links.map((l) => (
            <View key={l} style={[styles.chip, { backgroundColor: colors.bg, borderColor: colors.line }]}>
              <Icon name="link" size={16} color={colors.accent} />
              <Text variant="caption" color={colors.ink} numberOfLines={1} style={{ maxWidth: 150 }}>
                {l.replace(/^https?:\/\/(www\.)?/, '')}
              </Text>
              <Pressable onPress={() => c.removeLink(l)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('home.removeAttachment', { name: l })} style={[styles.x, { backgroundColor: colors.surface2 }]}>
                <Icon name="close" size={10} color={colors.muted} />
              </Pressable>
            </View>
          ))}
        </ScrollView>
      ) : null}
      <TextInput
        ref={input}
        value={c.prompt}
        onChangeText={c.setPrompt}
        placeholder={placeholder}
        placeholderTextColor={colors.faint}
        multiline
        onFocus={() => {
          setFocused(true);
          onFocusChange?.(true);
        }}
        onBlur={() => {
          setFocused(false);
          onFocusChange?.(false);
        }}
        accessibilityLabel={placeholder}
        onContentSizeChange={Platform.OS === 'web' ? (e) => setWebH(Math.min(24 * 5 + 16, Math.max(64, Math.ceil(e.nativeEvent.contentSize.height)))) : undefined}
        style={[styles.input, { color: colors.ink }, Platform.OS === 'web' ? ({ outlineStyle: 'none', height: webH } as never) : null]}
      />
      <Row style={{ justifyContent: 'space-between', paddingBottom: space.sm }}>
        <Row gap={space.xs}>
          <IconButton name="plus" label={t('home.attach')} onPress={() => setAttachOpen(true)} filled />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('home.mic')}
            onPress={async () => {
              const ok = await voice.start();
              if (!ok) toast(t('voice.micDeniedBody'), Platform.OS !== 'web' ? { label: t('voice.openSettings'), onPress: openSystemSettings } : undefined);
            }}
            style={[styles.iconBtn, { backgroundColor: colors.surface2 }]}>
            <Icon name="mic" size={18} color={colors.ink} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t('mode.title')} onPress={() => setModeOpen(true)} style={[styles.modePill, { borderColor: colors.line }]}>
            <Text variant="captionStrong">{t(`mode.${c.mode}`)}</Text>
            <Icon name="chevronDown" size={11} color={colors.muted} />
          </Pressable>
        </Row>
        {has ? (
          <Button title={t('home.plan')} size="md" icon="sparkles" onPress={plan} style={{ minHeight: 40, paddingHorizontal: 16 }} />
        ) : (
          <View style={[styles.send, { backgroundColor: colors.surface2 }]} accessibilityElementsHidden>
            <Icon name="send" size={17} color={colors.faint} />
          </View>
        )}
      </Row>
      <AttachSheet visible={attachOpen} onClose={() => setAttachOpen(false)} />
      <ModeSheet visible={modeOpen} onClose={() => setModeOpen(false)} value={c.mode} onChange={c.setMode} />
    </View>
  );
}

function Waveform({ level }: { level: number | null }) {
  const { colors } = useTheme();
  const amp = level === null ? 0.5 : Math.max(0.15, Math.min(1, (level + 60) / 60));
  return (
    <Row gap={3} style={{ height: 22 }}>
      {Array.from({ length: 18 }, (_, i) => (
        <View key={i} style={{ width: 3, borderRadius: 2, backgroundColor: colors.accent, height: 4 + Math.abs(Math.sin(i * 1.7 + Date.now() / 300)) * 18 * amp }} />
      ))}
    </Row>
  );
}

/** ASK-02: camera, photos, files, a link and scan, with the limits stated. */
function AttachSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useT();
  const { colors } = useTheme();
  const addLink = useComposer((s) => s.addLink);
  const [link, setLink] = useState('');
  const [linkOpen, setLinkOpen] = useState(false);
  const run = (fn: () => Promise<unknown>) => {
    onClose();
    setTimeout(() => void fn().catch(() => toast(t('common.error'))), 250);
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={t('attach.title')}>
      <Row gap={space.md}>
        <Tile icon="camera" label={t('attach.camera')} onPress={() => run(takePhoto)} />
        <Tile icon="photo" label={t('attach.photos')} onPress={() => run(pickPhotos)} />
      </Row>
      <OptionRow icon="doc" title={t('attach.files')} subtitle={t('attach.filesSub')} onPress={() => run(pickFiles)} />
      <OptionRow icon="scan" title={t('attach.scan')} subtitle={t('attach.scanSub')} onPress={() => run(takePhoto)} />
      <OptionRow icon="link" title={t('attach.link')} subtitle={t('attach.linkSub')} onPress={() => setLinkOpen((v) => !v)} />
      {linkOpen ? (
        <Row>
          <Field value={link} onChangeText={setLink} placeholder={t('attach.linkPlaceholder')} autoCapitalize="none" keyboardType="url" style={{ flex: 1 }} autoFocus />
          <Button
            title={t('attach.addLink')}
            size="md"
            disabled={!link.trim()}
            onPress={() => {
              if (addLink(link)) {
                setLink('');
                setLinkOpen(false);
                onClose();
              } else toast(t('attach.notLink'));
            }}
          />
        </Row>
      ) : null}
      <Text variant="caption" center color={colors.muted}>
        {t('attach.limits')}
      </Text>
    </Sheet>
  );
}

function Tile({ icon, label, onPress }: { icon: 'camera' | 'photo'; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.tile, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.8 : 1 }]}>
      <Icon name={icon} size={24} color={colors.accent} />
      <Text variant="captionStrong">{label}</Text>
    </Pressable>
  );
}

/** ASK-04: outcomes, not model names, with a relative cost hint. Best needs Pro. */
export function ModeSheet({ visible, onClose, value, onChange }: { visible: boolean; onClose: () => void; value: Mode; onChange: (m: Mode) => void }) {
  const { t } = useT();
  const { colors } = useTheme();
  const modes = useSession((s) => s.me?.limits.modes ?? ['auto', 'fast']);
  const rows: { m: Mode; icon: 'sparkles' | 'bolt' | 'star'; sub: string }[] = [
    { m: 'auto', icon: 'sparkles', sub: t('mode.autoSub') },
    { m: 'fast', icon: 'bolt', sub: t('mode.fastSub') },
    { m: 'best', icon: 'star', sub: t('mode.bestSub') },
  ];
  return (
    <Sheet visible={visible} onClose={onClose} title={t('mode.title')}>
      {rows.map((r) => {
        const locked = !modes.includes(r.m);
        return (
          <OptionRow
            key={r.m}
            icon={r.icon}
            title={t(`mode.${r.m}`)}
            subtitle={r.sub}
            selected={value === r.m}
            onPress={() => {
              onClose();
              if (locked) router.push({ pathname: '/paywall', params: { tier: 'pro', reason: 'best' } });
              else onChange(r.m);
            }}
            right={
              <Row gap={6}>
                {locked ? <Badge label={t('mode.pro')} tone="accent" /> : null}
                {locked ? <Icon name="lock" size={13} color={colors.muted} /> : null}
                <Text variant="caption">{t(MODE_COST[r.m])}</Text>
              </Row>
            }
          />
        );
      })}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.xl, borderWidth: 1.5, paddingHorizontal: space.md, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  input: { fontSize: 17, lineHeight: 24, minHeight: 64, maxHeight: 24 * 5 + 16, paddingTop: 12, paddingBottom: 8, textAlignVertical: 'top' },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  send: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  modePill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.pill, paddingHorizontal: 12, height: 34 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, paddingLeft: 6, paddingRight: 8, paddingVertical: 6 },
  thumb: { width: 30, height: 30, borderRadius: 6 },
  x: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  tplChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5, maxWidth: '100%' },
  tile: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: space.lg, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
});
