import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { useTheme } from '@/src/theme';

/** SF Symbol on iOS, Material Symbol name on Android and web. */
const ICONS = {
  mic: { ios: 'mic.fill', android: 'mic' },
  stop: { ios: 'stop.fill', android: 'stop' },
  pause: { ios: 'pause.fill', android: 'pause' },
  play: { ios: 'play.fill', android: 'play_arrow' },
  plus: { ios: 'plus', android: 'add' },
  search: { ios: 'magnifyingglass', android: 'search' },
  home: { ios: 'house', android: 'home' },
  homeFill: { ios: 'house.fill', android: 'home' },
  songs: { ios: 'music.note.list', android: 'library_music' },
  note: { ios: 'music.note', android: 'music_note' },
  piano: { ios: 'pianokeys', android: 'piano' },
  progress: { ios: 'chart.bar', android: 'bar_chart' },
  person: { ios: 'person.crop.circle', android: 'account_circle' },
  calendar: { ios: 'calendar', android: 'calendar_month' },
  check: { ios: 'checkmark', android: 'check' },
  checkCircle: { ios: 'checkmark.circle.fill', android: 'check_circle' },
  circle: { ios: 'circle', android: 'radio_button_unchecked' },
  close: { ios: 'xmark', android: 'close' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right' },
  chevronLeft: { ios: 'chevron.left', android: 'chevron_left' },
  chevronDown: { ios: 'chevron.down', android: 'expand_more' },
  share: { ios: 'square.and.arrow.up', android: 'ios_share' },
  doc: { ios: 'doc.text', android: 'description' },
  file: { ios: 'doc', android: 'draft' },
  folder: { ios: 'folder', android: 'folder' },
  waveform: { ios: 'waveform', android: 'graphic_eq' },
  ear: { ios: 'ear', android: 'hearing' },
  sparkles: { ios: 'sparkles', android: 'auto_awesome' },
  bell: { ios: 'bell', android: 'notifications' },
  gear: { ios: 'gearshape', android: 'settings' },
  trash: { ios: 'trash', android: 'delete' },
  pencil: { ios: 'pencil', android: 'edit' },
  star: { ios: 'star.fill', android: 'star' },
  starEmpty: { ios: 'star', android: 'star_outline' },
  lock: { ios: 'lock.fill', android: 'lock' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh' },
  speaker: { ios: 'speaker.wave.2', android: 'volume_up' },
  headphones: { ios: 'headphones', android: 'headphones' },
  list: { ios: 'list.bullet', android: 'list' },
  more: { ios: 'ellipsis', android: 'more_horiz' },
  send: { ios: 'arrow.up', android: 'arrow_upward' },
  question: { ios: 'questionmark.circle', android: 'help' },
  shield: { ios: 'lock.shield', android: 'shield' },
  download: { ios: 'arrow.down.doc', android: 'download' },
  printer: { ios: 'printer', android: 'print' },
  undo: { ios: 'arrow.uturn.backward', android: 'undo' },
  redo: { ios: 'arrow.uturn.forward', android: 'redo' },
  info: { ios: 'info.circle', android: 'info' },
  bolt: { ios: 'bolt.fill', android: 'bolt' },
  moon: { ios: 'moon', android: 'dark_mode' },
  repeat: { ios: 'repeat', android: 'repeat' },
  metronome: { ios: 'metronome', android: 'timer' },
  speed: { ios: 'gauge.with.dots.needle.50percent', android: 'speed' },
  hand: { ios: 'hand.raised', android: 'back_hand' },
  cable: { ios: 'cable.connector', android: 'cable' },
  bluetooth: { ios: 'antenna.radiowaves.left.and.right', android: 'bluetooth' },
  keyboard: { ios: 'keyboard', android: 'keyboard' },
  tap: { ios: 'hand.tap', android: 'touch_app' },
  flag: { ios: 'flag', android: 'flag' },
  chat: { ios: 'bubble.left', android: 'chat_bubble' },
  gift: { ios: 'gift', android: 'redeem' },
  clock: { ios: 'clock', android: 'schedule' },
  up: { ios: 'arrow.up', android: 'arrow_upward' },
  down: { ios: 'arrow.down', android: 'arrow_downward' },
  minus: { ios: 'minus', android: 'remove' },
  scissors: { ios: 'scissors', android: 'content_cut' },
  tree: { ios: 'tree', android: 'park' },
  trophy: { ios: 'trophy', android: 'emoji_events' },
  flame: { ios: 'flame.fill', android: 'local_fire_department' },
} as const;

export type IconName = keyof typeof ICONS;

type Props = { name: IconName; size?: number; color?: ColorValue } & Omit<ComponentProps<typeof SymbolView>, 'name' | 'tintColor'>;

export function Icon({ name, size = 20, color, ...rest }: Props) {
  const { colors } = useTheme();
  const n = ICONS[name];
  return <SymbolView name={{ ios: n.ios, android: n.android, web: n.android } as never} size={size} tintColor={color ?? colors.ink} {...rest} />;
}
