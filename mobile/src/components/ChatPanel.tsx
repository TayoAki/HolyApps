import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { api, friendlyError } from '@/src/api/client';
import type { ChatContext } from '@/src/api/contract';
import { VerseChip } from '@/src/components/VerseChip';
import { useQuery } from '@/src/db/client';
import { addMessage, createChat, getMessages, type Chat, type Message } from '@/src/db/repo';
import { requirePremium } from '@/src/lib/gates';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Chip, Icon, Row, Text } from '@/src/ui';

export function ChatPanel({
  scope,
  scopeId,
  chatId: initialChatId,
  title,
  buildContext,
  suggestions,
  intro,
  scopeLabel,
  onScopeRemoved,
  bottomInset = 0,
  prefill,
}: {
  scope: Chat['scope'];
  scopeId: string | null;
  chatId?: string | null;
  title: string;
  buildContext: () => Promise<ChatContext>;
  suggestions: string[];
  intro?: React.ReactNode;
  scopeLabel?: string;
  onScopeRemoved?: () => void;
  bottomInset?: number;
  prefill?: string;
}) {
  const { colors } = useTheme();
  const [chatId, setChatId] = useState<string | null>(initialChatId ?? null);
  const [input, setInput] = useState(prefill ?? '');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ text: string; message: string } | null>(null);
  const listRef = useRef<FlatList<Message>>(null);
  const { translation, answers, shareTraditionWithAI } = useSettings();

  useEffect(() => setChatId(initialChatId ?? null), [initialChatId]);
  useEffect(() => {
    if (prefill) setInput(prefill);
  }, [prefill]);

  const { data: messages } = useQuery<Message[]>(async () => (chatId ? getMessages(chatId) : []), [chatId], ['chats']);

  const send = async (text: string) => {
    const t = text.trim();
    if (!t || sending) return;
    if (!requirePremium('Renew to ask questions about Scripture.')) return;
    setInput('');
    setError(null);
    setSending(true);
    let id = chatId;
    try {
      if (!id) {
        id = await createChat(scope, scopeId, title || t.slice(0, 60));
        setChatId(id);
      }
      await addMessage(id, 'user', t);
      const history = [...(messages ?? []).map((m) => ({ role: m.role, content: m.body })), { role: 'user' as const, content: t }].slice(-12);
      const res = await api.chat({
        messages: history,
        context: await buildContext(),
        translation,
        tradition: shareTraditionWithAI && answers.tradition && answers.tradition !== 'prefer_not' ? answers.tradition : undefined,
      });
      await addMessage(id, 'assistant', res.reply, res.verses, res.followUps);
    } catch (e) {
      setError({ text: t, message: friendlyError(e) });
    } finally {
      setSending(false);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 150);
    }
  };

  const empty = !messages?.length && !sending;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }} keyboardVerticalOffset={bottomInset}>
      <FlatList
        ref={listRef}
        data={messages ?? []}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: space.xl, gap: space.md, flexGrow: 1 }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        ListHeaderComponent={
          empty ? (
            <View style={{ gap: space.md }}>
              {intro}
              <Text variant="label">Try asking</Text>
              {suggestions.map((s) => (
                <Pressable key={s} accessibilityRole="button" onPress={() => send(s)} style={[styles.suggestion, { backgroundColor: colors.surface, borderColor: colors.line }]}>
                  <Icon name="sparkles" size={15} color={colors.accent} />
                  <Text style={{ flex: 1 }}>{s}</Text>
                </Pressable>
              ))}
            </View>
          ) : undefined
        }
        renderItem={({ item, index }) => (
          <View style={{ alignItems: item.role === 'user' ? 'flex-end' : 'flex-start', gap: space.sm }}>
            <View style={[styles.bubble, item.role === 'user' ? { backgroundColor: colors.ink } : { backgroundColor: colors.surface, borderColor: colors.line, borderWidth: StyleSheet.hairlineWidth }]}>
              <Text color={item.role === 'user' ? colors.bg : colors.ink} selectable>
                {item.body}
              </Text>
            </View>
            {item.verses.length ? (
              <Row gap={6} style={{ flexWrap: 'wrap' }}>
                {item.verses.map((v) => (
                  <VerseChip key={`${v.book}.${v.chapter}.${v.verseStart}`} refValue={v} short />
                ))}
              </Row>
            ) : null}
            {item.role === 'assistant' && index === (messages?.length ?? 0) - 1 && item.followUps.length ? (
              <Row gap={6} style={{ flexWrap: 'wrap' }}>
                {item.followUps.map((f) => (
                  <Chip key={f} label={f} onPress={() => send(f)} />
                ))}
              </Row>
            ) : null}
          </View>
        )}
        ListFooterComponent={
          <View style={{ gap: space.sm }}>
            {sending ? (
              <Row gap={space.sm}>
                <ActivityIndicator size="small" />
                <Text variant="caption">Thinking…</Text>
              </Row>
            ) : null}
            {error ? (
              <View style={[styles.bubble, { backgroundColor: colors.recordSoft }]}>
                <Text>{error.message}</Text>
                <Text variant="bodyStrong" color={colors.accent} onPress={() => send(error.text)}>
                  Try again
                </Text>
              </View>
            ) : null}
          </View>
        }
      />
      <View style={[styles.composer, { borderColor: colors.line, backgroundColor: colors.bg }]}>
        {scopeLabel ? (
          <Row style={{ marginBottom: space.sm }}>
            <Chip label={scopeLabel} icon="close" selected onPress={onScopeRemoved} />
          </Row>
        ) : null}
        <Row>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask a question…"
            placeholderTextColor={colors.faint}
            multiline
            style={[styles.input, { color: colors.ink, backgroundColor: colors.surface, borderColor: colors.line }]}
          />
          <Pressable accessibilityRole="button" accessibilityLabel="Send" disabled={!input.trim() || sending} onPress={() => send(input)} style={[styles.send, { backgroundColor: input.trim() ? colors.ink : colors.surface2 }]}>
            <Icon name="send" size={18} color={input.trim() ? colors.bg : colors.faint} />
          </Pressable>
        </Row>
        <Text variant="caption" center style={{ marginTop: 6, fontSize: 11 }}>
          AI can make mistakes. Check answers against Scripture, and bring personal matters to your pastor.
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  bubble: { maxWidth: '88%', borderRadius: radius.lg, paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.sm },
  composer: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, paddingHorizontal: space.md, paddingTop: 10, paddingBottom: 10, fontSize: 16, maxHeight: 120 },
  send: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
