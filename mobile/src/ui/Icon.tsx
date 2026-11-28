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
  book: { ios: 'book', android: 'menu_book' },
  bookFill: { ios: 'book.fill', android: 'menu_book' },
  home: { ios: 'sun.max', android: 'wb_sunny' },
  homeFill: { ios: 'sun.max.fill', android: 'wb_sunny' },
  notes: { ios: 'note.text', android: 'description' },
  person: { ios: 'person.crop.circle', android: 'account_circle' },
  calendar: { ios: 'calendar', android: 'calendar_month' },
  flame: { ios: 'flame.fill', android: 'local_fire_department' },
  check: { ios: 'checkmark', android: 'check' },
  checkCircle: { ios: 'checkmark.circle.fill', android: 'check_circle' },
  close: { ios: 'xmark', android: 'close' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right' },
  chevronLeft: { ios: 'chevron.left', android: 'chevron_left' },
  chevronDown: { ios: 'chevron.down', android: 'expand_more' },
  share: { ios: 'square.and.arrow.up', android: 'ios_share' },
  doc: { ios: 'doc.text', android: 'description' },
  link: { ios: 'link', android: 'link' },
  camera: { ios: 'camera', android: 'photo_camera' },
  photo: { ios: 'photo', android: 'image' },
  waveform: { ios: 'waveform', android: 'graphic_eq' },
  bookmark: { ios: 'bookmark.fill', android: 'bookmark' },
  sparkles: { ios: 'sparkles', android: 'auto_awesome' },
  chat: { ios: 'bubble.left.and.text.bubble.right', android: 'forum' },
  bell: { ios: 'bell', android: 'notifications' },
  gear: { ios: 'gearshape', android: 'settings' },
  trash: { ios: 'trash', android: 'delete' },
  pencil: { ios: 'pencil', android: 'edit' },
  star: { ios: 'star.fill', android: 'star' },
  lock: { ios: 'lock.fill', android: 'lock' },
  heart: { ios: 'heart', android: 'favorite' },
  hands: { ios: 'hands.and.sparkles', android: 'volunteer_activism' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh' },
  speaker: { ios: 'speaker.wave.2', android: 'volume_up' },
  list: { ios: 'list.bullet', android: 'list' },
  folder: { ios: 'folder', android: 'folder' },
  more: { ios: 'ellipsis', android: 'more_horiz' },
  send: { ios: 'arrow.up', android: 'arrow_upward' },
  highlighter: { ios: 'highlighter', android: 'border_color' },
  quote: { ios: 'quote.opening', android: 'format_quote' },
  cards: { ios: 'rectangle.on.rectangle', android: 'style' },
  question: { ios: 'questionmark.circle', android: 'help' },
  shield: { ios: 'lock.shield', android: 'shield' },
  pin: { ios: 'pin.fill', android: 'push_pin' },
  skipBack: { ios: 'gobackward.15', android: 'replay' },
  skipForward: { ios: 'goforward.15', android: 'forward_media' },
  download: { ios: 'arrow.down.doc', android: 'download' },
  textformat: { ios: 'textformat.size', android: 'format_size' },
  undo: { ios: 'arrow.uturn.backward', android: 'undo' },
  info: { ios: 'info.circle', android: 'info' },
  gift: { ios: 'gift', android: 'redeem' },
  chart: { ios: 'chart.bar', android: 'bar_chart' },
  keyboard: { ios: 'keyboard', android: 'keyboard' },
  bolt: { ios: 'bolt.fill', android: 'bolt' },
  moon: { ios: 'moon', android: 'dark_mode' },
  church: { ios: 'building.columns', android: 'church' },
  people: { ios: 'person.2', android: 'group' },
} as const;

export type IconName = keyof typeof ICONS;

type Props = { name: IconName; size?: number; color?: ColorValue } & Omit<ComponentProps<typeof SymbolView>, 'name' | 'tintColor'>;

export function Icon({ name, size = 20, color, ...rest }: Props) {
  const { colors } = useTheme();
  const n = ICONS[name];
  return (
    <SymbolView
      name={{ ios: n.ios, android: n.android, web: n.android } as never}
      size={size}
      tintColor={color ?? colors.ink}
      {...rest}
    />
  );
}
