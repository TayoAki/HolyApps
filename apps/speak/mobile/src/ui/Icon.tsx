import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { useTheme } from '@/src/theme';

/** SF Symbol on iOS, Material Symbol name on Android and web. */
const ICONS = {
  mic: { ios: 'mic.fill', android: 'mic' },
  micOff: { ios: 'mic.slash.fill', android: 'mic_off' },
  stop: { ios: 'stop.fill', android: 'stop' },
  pause: { ios: 'pause.fill', android: 'pause' },
  play: { ios: 'play.fill', android: 'play_arrow' },
  plus: { ios: 'plus', android: 'add' },
  search: { ios: 'magnifyingglass', android: 'search' },
  home: { ios: 'sun.max', android: 'wb_sunny' },
  homeFill: { ios: 'sun.max.fill', android: 'wb_sunny' },
  talk: { ios: 'bubble.left.and.bubble.right', android: 'forum' },
  talkFill: { ios: 'bubble.left.and.bubble.right.fill', android: 'forum' },
  phrases: { ios: 'text.book.closed', android: 'menu_book' },
  phrasesFill: { ios: 'text.book.closed.fill', android: 'menu_book' },
  person: { ios: 'person.crop.circle', android: 'account_circle' },
  personFill: { ios: 'person.crop.circle.fill', android: 'account_circle' },
  calendar: { ios: 'calendar', android: 'calendar_month' },
  flame: { ios: 'flame.fill', android: 'local_fire_department' },
  check: { ios: 'checkmark', android: 'check' },
  checkCircle: { ios: 'checkmark.circle.fill', android: 'check_circle' },
  circle: { ios: 'circle', android: 'radio_button_unchecked' },
  close: { ios: 'xmark', android: 'close' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right' },
  chevronLeft: { ios: 'chevron.left', android: 'chevron_left' },
  chevronDown: { ios: 'chevron.down', android: 'expand_more' },
  chevronUp: { ios: 'chevron.up', android: 'expand_less' },
  share: { ios: 'square.and.arrow.up', android: 'ios_share' },
  waveform: { ios: 'waveform', android: 'graphic_eq' },
  sparkles: { ios: 'sparkles', android: 'auto_awesome' },
  bell: { ios: 'bell', android: 'notifications' },
  gear: { ios: 'gearshape', android: 'settings' },
  trash: { ios: 'trash', android: 'delete' },
  pencil: { ios: 'pencil', android: 'edit' },
  star: { ios: 'star.fill', android: 'star' },
  lock: { ios: 'lock.fill', android: 'lock' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh' },
  speaker: { ios: 'speaker.wave.2', android: 'volume_up' },
  slow: { ios: 'tortoise', android: 'slow_motion_video' },
  translate: { ios: 'character.bubble', android: 'translate' },
  list: { ios: 'list.bullet', android: 'list' },
  more: { ios: 'ellipsis', android: 'more_horiz' },
  send: { ios: 'arrow.up', android: 'arrow_upward' },
  cards: { ios: 'rectangle.on.rectangle', android: 'style' },
  question: { ios: 'questionmark.circle', android: 'help' },
  shield: { ios: 'lock.shield', android: 'shield' },
  info: { ios: 'info.circle', android: 'info' },
  chart: { ios: 'chart.bar', android: 'bar_chart' },
  keyboard: { ios: 'keyboard', android: 'keyboard' },
  bolt: { ios: 'bolt.fill', android: 'bolt' },
  lightbulb: { ios: 'lightbulb', android: 'lightbulb' },
  globe: { ios: 'globe', android: 'language' },
  hand: { ios: 'hand.raised', android: 'back_hand' },
  thumbsUp: { ios: 'hand.thumbsup', android: 'thumb_up' },
  thumbsDown: { ios: 'hand.thumbsdown', android: 'thumb_down' },
  download: { ios: 'arrow.down.doc', android: 'download' },
  mail: { ios: 'envelope', android: 'mail' },
  doc: { ios: 'doc.text', android: 'description' },
  people: { ios: 'person.2', android: 'group' },
  face: { ios: 'face.smiling', android: 'sentiment_satisfied' },
  // life areas
  health: { ios: 'cross.case', android: 'medical_services' },
  homeArea: { ios: 'house', android: 'home' },
  food: { ios: 'fork.knife', android: 'restaurant' },
  work: { ios: 'briefcase', android: 'work' },
  money: { ios: 'dollarsign.circle', android: 'payments' },
  school: { ios: 'graduationcap', android: 'school' },
  transport: { ios: 'bus', android: 'directions_bus' },
  safety: { ios: 'shield.lefthalf.filled', android: 'local_police' },
  social: { ios: 'person.2.wave.2', android: 'diversity_3' },
  phone: { ios: 'phone', android: 'call' },
  phoneDown: { ios: 'phone.down.fill', android: 'call_end' },
} as const;

export type IconName = keyof typeof ICONS;

type Props = { name: IconName; size?: number; color?: ColorValue } & Omit<ComponentProps<typeof SymbolView>, 'name' | 'tintColor'>;

export function Icon({ name, size = 20, color, ...rest }: Props) {
  const { colors } = useTheme();
  const n = ICONS[name];
  return <SymbolView name={{ ios: n.ios, android: n.android, web: n.android } as never} size={size} tintColor={color ?? colors.ink} {...rest} />;
}

export const AREA_ICON: Record<string, IconName> = {
  health: 'health',
  home: 'homeArea',
  food: 'food',
  work: 'work',
  money: 'money',
  school: 'school',
  transport: 'transport',
  safety: 'safety',
  social: 'social',
  phone: 'phone',
};
