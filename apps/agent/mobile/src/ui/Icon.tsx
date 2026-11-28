import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { useTheme } from '@/src/theme';

/** SF Symbol on iOS, Material Symbol name on Android and web. */
const ICONS = {
  home: { ios: 'house', android: 'home' },
  homeFill: { ios: 'house.fill', android: 'home' },
  folder: { ios: 'folder', android: 'folder' },
  folderFill: { ios: 'folder.fill', android: 'folder' },
  repeat: { ios: 'repeat', android: 'repeat' },
  person: { ios: 'person.crop.circle', android: 'account_circle' },
  plus: { ios: 'plus', android: 'add' },
  mic: { ios: 'mic.fill', android: 'mic' },
  send: { ios: 'arrow.up', android: 'arrow_upward' },
  stop: { ios: 'stop.fill', android: 'stop' },
  close: { ios: 'xmark', android: 'close' },
  check: { ios: 'checkmark', android: 'check' },
  checkCircle: { ios: 'checkmark.circle.fill', android: 'check_circle' },
  circle: { ios: 'circle', android: 'radio_button_unchecked' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right' },
  chevronLeft: { ios: 'chevron.left', android: 'chevron_left' },
  chevronDown: { ios: 'chevron.down', android: 'expand_more' },
  chevronUp: { ios: 'chevron.up', android: 'expand_less' },
  share: { ios: 'square.and.arrow.up', android: 'ios_share' },
  more: { ios: 'ellipsis', android: 'more_horiz' },
  star: { ios: 'star.fill', android: 'star' },
  starOutline: { ios: 'star', android: 'star_outline' },
  bell: { ios: 'bell', android: 'notifications' },
  gear: { ios: 'gearshape', android: 'settings' },
  trash: { ios: 'trash', android: 'delete' },
  pencil: { ios: 'pencil', android: 'edit' },
  lock: { ios: 'lock.fill', android: 'lock' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh' },
  bolt: { ios: 'bolt.fill', android: 'bolt' },
  sparkles: { ios: 'sparkles', android: 'auto_awesome' },
  camera: { ios: 'camera', android: 'photo_camera' },
  photo: { ios: 'photo.on.rectangle', android: 'photo_library' },
  doc: { ios: 'doc.text', android: 'description' },
  scan: { ios: 'doc.viewfinder', android: 'document_scanner' },
  link: { ios: 'link', android: 'link' },
  search: { ios: 'magnifyingglass', android: 'search' },
  receipt: { ios: 'scroll', android: 'receipt_long' },
  table: { ios: 'tablecells', android: 'table_chart' },
  chart: { ios: 'chart.bar', android: 'bar_chart' },
  slides: { ios: 'rectangle.on.rectangle', android: 'slideshow' },
  mail: { ios: 'envelope', android: 'mail' },
  checklist: { ios: 'checklist', android: 'checklist' },
  list: { ios: 'list.bullet', android: 'list' },
  map: { ios: 'map', android: 'map' },
  megaphone: { ios: 'megaphone', android: 'campaign' },
  people: { ios: 'person.2', android: 'group' },
  globe: { ios: 'globe', android: 'language' },
  clock: { ios: 'clock', android: 'schedule' },
  copy: { ios: 'doc.on.doc', android: 'content_copy' },
  download: { ios: 'arrow.down.circle', android: 'download' },
  archive: { ios: 'archivebox', android: 'archive' },
  info: { ios: 'info.circle', android: 'info' },
  question: { ios: 'questionmark.circle', android: 'help' },
  shield: { ios: 'lock.shield', android: 'shield' },
  gift: { ios: 'gift', android: 'redeem' },
  card: { ios: 'creditcard', android: 'credit_card' },
  moon: { ios: 'moon', android: 'dark_mode' },
  cloud: { ios: 'cloud', android: 'cloud' },
  coins: { ios: 'circle.hexagongrid', android: 'toll' },
  pause: { ios: 'pause.fill', android: 'pause' },
  play: { ios: 'play.fill', android: 'play_arrow' },
  keyboard: { ios: 'keyboard', android: 'keyboard' },
  palette: { ios: 'paintpalette', android: 'palette' },
  expand: { ios: 'arrow.up.left.and.arrow.down.right', android: 'open_in_full' },
  external: { ios: 'arrow.up.right.square', android: 'open_in_new' },
  wave: { ios: 'waveform', android: 'graphic_eq' },
  sliders: { ios: 'slider.horizontal.3', android: 'tune' },
  apple: { ios: 'apple.logo', android: 'phone_iphone' },
  google: { ios: 'g.circle', android: 'account_circle' },
  arrowUp: { ios: 'arrow.up', android: 'arrow_upward' },
} as const;

export type IconName = keyof typeof ICONS;

type Props = { name: IconName; size?: number; color?: ColorValue } & Omit<ComponentProps<typeof SymbolView>, 'name' | 'tintColor'>;

export function Icon({ name, size = 20, color, ...rest }: Props) {
  const { colors } = useTheme();
  const n = ICONS[name];
  return <SymbolView name={{ ios: n.ios, android: n.android, web: n.android } as never} size={size} tintColor={color ?? colors.ink} {...rest} />;
}
