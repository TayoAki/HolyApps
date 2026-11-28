import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import { useSession } from '@/src/store/session';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Card, Icon, Row, Section, Text, toast, TopBar } from '@/src/ui';

const FAQ: [string, string][] = [
  ['What are previews?', 'Four quick still images of your idea. They cost previews, not video seconds, and you get 8 free every day. Pick the one you like and only that one becomes a video.'],
  ['How do refunds work?', 'If a render fails, every second comes back by itself, and you get one free retry. If a clip is done but not what you asked for, tap "Not what you asked for?" within 24 hours, before you save or share it. Free: 1 a week. Plus: 5 a month. Pro: 15 a month.'],
  ['What do the seconds mean?', 'Seconds of finished Standard video. A 6-second Standard clip uses 6. Draft uses half, Best uses three per second. The button always shows the exact number before you tap.'],
  ["What we don't make", "Anyone under 18 in sexual or violent scenes, nudity or sexual content, graphic violence, real public figures, and characters or brands owned by other companies. We check before charging and tell you why, so no seconds are used."],
  ['How do I cancel?', 'Me, then your plan, then Manage or cancel. It opens the App Store subscription sheet. Your seconds stay until the end of the period; bought seconds never expire.'],
];

/** ACC-01 Help: short FAQ and a contact form with the user id and last render attached. */
export default function Help() {
  const { colors } = useTheme();
  const { contact } = useLocalSearchParams<{ contact?: string }>();
  const me = useSession((s) => s.me);
  const running = useSession((s) => s.running);
  const [open, setOpen] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar title="Help" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge, gap: space.sm }}>
        {contact ? null : FAQ.map(([q, a], i) => (
          <Pressable key={q} accessibilityRole="button" accessibilityState={{ expanded: open === i }} onPress={() => setOpen(open === i ? null : i)} style={[styles.faq, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="bodyStrong" style={{ flex: 1 }}>
                {q}
              </Text>
              <Icon name={open === i ? 'chevronDown' : 'chevronRight'} size={14} color={colors.muted} />
            </Row>
            {open === i ? <Text muted>{a}</Text> : null}
          </Pressable>
        ))}
        <Section title="Contact us">
          {sent ? (
            <Card tone="free">
              <Text variant="bodyStrong">Thanks. We reply within 48 hours.</Text>
            </Card>
          ) : (
            <>
              <TextInput
                value={message}
                onChangeText={setMessage}
                multiline
                placeholder="What happened? Your account id and last clip are attached."
                placeholderTextColor={colors.faint}
                style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.surface }]}
              />
              <Button
                title="Send"
                variant="ink"
                disabled={!message.trim()}
                loading={busy}
                onPress={async () => {
                  setBusy(true);
                  try {
                    await api.support({ message: message.trim(), ...(me?.identity?.email ? { email: me.identity.email } : {}), ...(Object.keys(running)[0] ? { lastRenderId: Object.keys(running)[0] } : {}) });
                    setSent(true);
                  } catch (e) {
                    toast(friendlyError(e));
                  }
                  setBusy(false);
                }}
              />
              <Text variant="caption">We reply within 48 hours. Account {me?.userId ?? ''}.</Text>
            </>
          )}
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  faq: { borderRadius: radius.md, padding: space.md, gap: space.sm, borderWidth: StyleSheet.hairlineWidth },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md, minHeight: 110, textAlignVertical: 'top', fontSize: 15 },
});
