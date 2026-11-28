import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { useTheme } from '@/src/theme';

/** SF Symbol on iOS, Material Symbol name on Android and web. */
const ICONS = {
  sparkles: { ios: 'sparkles', android: 'auto_awesome' },
  video: { ios: 'film', android: 'movie' },
  photo: { ios: 'photo', android: 'image' },
  poster: { ios: 'doc.richtext', android: 'article' },
  animate: { ios: 'photo.badge.arrow.down', android: 'animated_images' },
  play: { ios: 'play.fill', android: 'play_arrow' },
  pause: { ios: 'pause.fill', android: 'pause' },
  reroll: { ios: 'arrow.triangle.2.circlepath', android: 'autorenew' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh' },
  wand: { ios: 'wand.and.stars', android: 'auto_fix_high' },
  sliders: { ios: 'slider.horizontal.3', android: 'tune' },
  plus: { ios: 'plus', android: 'add' },
  close: { ios: 'xmark', android: 'close' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right' },
  chevronLeft: { ios: 'chevron.left', android: 'chevron_left' },
  chevronDown: { ios: 'chevron.down', android: 'expand_more' },
  check: { ios: 'checkmark', android: 'check' },
  checkCircle: { ios: 'checkmark.circle.fill', android: 'check_circle' },
  heart: { ios: 'heart', android: 'favorite_border' },
  heartFill: { ios: 'heart.fill', android: 'favorite' },
  trash: { ios: 'trash', android: 'delete' },
  share: { ios: 'square.and.arrow.up', android: 'ios_share' },
  save: { ios: 'square.and.arrow.down', android: 'download' },
  lock: { ios: 'lock.fill', android: 'lock' },
  bolt: { ios: 'bolt.fill', android: 'bolt' },
  clock: { ios: 'clock', android: 'schedule' },
  person: { ios: 'person.crop.circle', android: 'account_circle' },
  gear: { ios: 'gearshape', android: 'settings' },
  bell: { ios: 'bell', android: 'notifications' },
  question: { ios: 'questionmark.circle', android: 'help' },
  info: { ios: 'info.circle', android: 'info' },
  shield: { ios: 'checkmark.shield', android: 'verified_user' },
  flag: { ios: 'flag', android: 'flag' },
  thumbUp: { ios: 'hand.thumbsup', android: 'thumb_up' },
  thumbDown: { ios: 'hand.thumbsdown', android: 'thumb_down' },
  undo: { ios: 'arrow.uturn.backward', android: 'undo' },
  brush: { ios: 'paintbrush.pointed', android: 'brush' },
  eraser: { ios: 'eraser', android: 'ink_eraser' },
  text: { ios: 'textformat', android: 'title' },
  aspect: { ios: 'aspectratio', android: 'aspect_ratio' },
  sound: { ios: 'speaker.wave.2', android: 'volume_up' },
  soundOff: { ios: 'speaker.slash', android: 'volume_off' },
  search: { ios: 'magnifyingglass', android: 'search' },
  bulb: { ios: 'lightbulb', android: 'lightbulb' },
  bulbFill: { ios: 'lightbulb.fill', android: 'lightbulb' },
  stack: { ios: 'square.stack', android: 'video_library' },
  stackFill: { ios: 'square.stack.fill', android: 'video_library' },
  createTab: { ios: 'plus.square', android: 'add_box' },
  createTabFill: { ios: 'plus.square.fill', android: 'add_box' },
  timer: { ios: 'timer', android: 'timer' },
  receipt: { ios: 'list.bullet.rectangle', android: 'receipt_long' },
  card: { ios: 'creditcard', android: 'credit_card' },
  mail: { ios: 'envelope', android: 'mail' },
  apple: { ios: 'apple.logo', android: 'phone_iphone' },
  globe: { ios: 'globe', android: 'language' },
  copy: { ios: 'doc.on.doc', android: 'content_copy' },
  more: { ios: 'ellipsis', android: 'more_horiz' },
  star: { ios: 'star.fill', android: 'star' },
  offline: { ios: 'wifi.slash', android: 'wifi_off' },
  warning: { ios: 'exclamationmark.triangle', android: 'warning' },
  refund: { ios: 'arrow.uturn.backward.circle', android: 'replay' },
  extend: { ios: 'arrow.right.to.line', android: 'last_page' },
  hd: { ios: 'sparkle.magnifyingglass', android: 'hd' },
  message: { ios: 'message', android: 'sms' },
  music: { ios: 'music.note', android: 'music_note' },
  camera: { ios: 'camera', android: 'photo_camera' },
  layers: { ios: 'square.3.layers.3d', android: 'layers' },
  download: { ios: 'arrow.down.circle', android: 'download_for_offline' },
  data: { ios: 'externaldrive', android: 'storage' },
  moon: { ios: 'moon', android: 'dark_mode' },
  restore: { ios: 'arrow.uturn.left.circle', android: 'restore_from_trash' },
  select: { ios: 'checkmark.circle', android: 'check_circle_outline' },
  grid: { ios: 'square.grid.2x2', android: 'grid_view' },
  pencil: { ios: 'pencil', android: 'edit' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout' },
  tiktok: { ios: 'music.note', android: 'music_note' },
  instagram: { ios: 'camera.circle', android: 'photo_camera' },
} as const;

export type IconName = keyof typeof ICONS;

type Props = { name: IconName; size?: number; color?: ColorValue } & Omit<ComponentProps<typeof SymbolView>, 'name' | 'tintColor'>;

export function Icon({ name, size = 20, color, ...rest }: Props) {
  const { colors } = useTheme();
  const n = ICONS[name];
  return <SymbolView name={{ ios: n.ios, android: n.android, web: n.android } as never} size={size} tintColor={color ?? colors.ink} {...rest} />;
}
