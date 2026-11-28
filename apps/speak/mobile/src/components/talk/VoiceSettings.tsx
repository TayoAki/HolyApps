import type { ReactNode } from 'react';
import { View } from 'react-native';

import { BottomSheet } from '@/src/components/BottomSheet';
import { useT } from '@/src/i18n';
import { useSettings } from '@/src/store/settings';
import { space } from '@/src/theme';
import { Button, Segmented, Text } from '@/src/ui';

/** TALK-09 Voice & speed, from the conversation's gear. */
export function SettingsSheet({ visible, onClose, onInputMode, standard }: { visible: boolean; onClose: () => void; onInputMode?: (m: 'handsfree' | 'hold') => void; standard?: boolean }) {
  const t = useT();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('voice.title')}>
      <VoiceSettings onInputMode={onInputMode} standard={standard} />
      <Text variant="caption">{t('voice.applyNext')}</Text>
      <Button title={t('common.done')} onPress={onClose} />
    </BottomSheet>
  );
}

export function VoiceSettings({ onInputMode, standard }: { onInputMode?: (m: 'handsfree' | 'hold') => void; standard?: boolean }) {
  const t = useT();
  const s = useSettings();
  const row = (label: string, el: ReactNode) => (
    <View style={{ gap: space.sm }}>
      <Text variant="label">{label}</Text>
      {el}
    </View>
  );
  return (
    <View style={{ gap: space.lg }}>
      {row(
        t('voice.speed'),
        <Segmented
          value={s.speed <= 0.8 ? 'slower' : s.speed < 1 ? 'bit' : 'normal'}
          onChange={(v) => s.set({ speed: v === 'slower' ? 0.8 : v === 'bit' ? (s.level === 'A1' || s.level === 'A2' ? 0.85 : 0.9) : 1 })}
          options={[
            { value: 'slower', label: t('voice.slower') },
            { value: 'bit', label: t('voice.bitSlower') },
            { value: 'normal', label: t('voice.normal') },
          ]}
        />,
      )}
      {row(
        t('voice.wait'),
        <Segmented
          value={s.wait}
          onChange={(v) => s.set({ wait: v })}
          options={[
            { value: 'normal', label: t('voice.waitNormal') },
            { value: 'longer', label: t('voice.waitLonger') },
            { value: 'longest', label: t('voice.waitLongest') },
          ]}
        />,
      )}
      {row(
        t('voice.corrections'),
        <Segmented
          value={s.corrections}
          onChange={(v) => s.set({ corrections: v })}
          options={[
            { value: 'during', label: t('voice.during') },
            { value: 'recap', label: t('voice.recapOnly') },
          ]}
        />,
      )}
      {row(
        t('voice.captions'),
        <Segmented
          value={s.captions ? 'on' : 'off'}
          onChange={(v) => s.set({ captions: v === 'on' })}
          options={[
            { value: 'on', label: 'CC' },
            { value: 'off', label: '—' },
          ]}
        />,
      )}
      {!standard
        ? row(
            t('voice.input'),
            <Segmented
              value={s.inputMode}
              onChange={(v) => (onInputMode ? onInputMode(v) : s.set({ inputMode: v }))}
              options={[
                { value: 'handsfree', label: t('voice.handsFree') },
                { value: 'hold', label: t('voice.hold') },
              ]}
            />,
          )
        : null}
      {row(
        t('voice.source'),
        <Segmented
          value={s.voiceSource}
          onChange={(v) => s.set({ voiceSource: v })}
          options={[
            { value: 'server', label: t('voice.server') },
            { value: 'device', label: t('voice.device') },
          ]}
        />,
      )}
    </View>
  );
}

