import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { ChatContext } from '@/src/api/contract';
import { passageText } from '@/src/bible/db';
import { formatRef, type ScriptureRef } from '@/src/bible/reference';
import { ChatPanel } from '@/src/components/ChatPanel';
import { confirm } from '@/src/components/Sheets';
import { useQuery } from '@/src/db/client';
import { deleteChat, listChats, type Chat } from '@/src/db/repo';
import { formatDate } from '@/src/lib/util';
import { space, useTheme } from '@/src/theme';
import { Button, EmptyState, IconButton, ListRow, Row, Text, TopBar } from '@/src/ui';

/** BIB-06: Bible chat with starters, history, and passage context when opened from a verse. */
export default function Ask() {
  const { colors } = useTheme();
  const p = useLocalSearchParams<{ book?: string; chapter?: string; vs?: string; ve?: string; q?: string; chatId?: string }>();
  const passage: ScriptureRef | null = p.book ? { book: Number(p.book), chapter: Number(p.chapter), verseStart: Number(p.vs), verseEnd: Number(p.ve) } : null;
  const [scoped, setScoped] = useState(!!passage);
  const [chatId, setChatId] = useState<string | null>(p.chatId ?? null);
  const [history, setHistory] = useState(false);
  const [session, setSession] = useState(0);
  const { data: chats } = useQuery(() => listChats(), [], ['chats']);

  useEffect(() => setScoped(!!passage), [p.book, p.chapter, p.vs]); // eslint-disable-line react-hooks/exhaustive-deps

  const usePassage = scoped && passage;
  const suggestions = usePassage
    ? [`Explain ${formatRef(passage)} in context`, 'What do the key words mean?', 'How can I apply this today?', 'Where else does the Bible say this?']
    : ['What does the Bible say about worry?', 'Explain John 3:16 in context', 'Find a verse about forgiveness', 'Write a short prayer for my week'];

  const buildContext = async (): Promise<ChatContext> =>
    usePassage ? { kind: 'passage', ref: passage!, text: await passageText(passage!) } : { kind: 'general' };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <TopBar
        title="Ask"
        right={
          <Row gap={0}>
            <IconButton name="list" label="Past conversations" onPress={() => setHistory(true)} />
            <IconButton name="plus" label="New conversation" onPress={() => { setChatId(null); setSession((s) => s + 1); }} />
          </Row>
        }
      />
      <ChatPanel
        key={`${chatId ?? 'new'}-${session}-${usePassage ? 'p' : 'g'}`}
        scope={usePassage ? 'passage' : 'general'}
        scopeId={usePassage ? `${passage!.book}.${passage!.chapter}.${passage!.verseStart}-${passage!.verseEnd}` : null}
        chatId={chatId}
        title={usePassage ? formatRef(passage!) : 'Bible question'}
        prefill={p.q}
        scopeLabel={usePassage ? formatRef(passage!) : undefined}
        onScopeRemoved={() => setScoped(false)}
        suggestions={suggestions}
        intro={
          <View style={{ gap: space.sm, marginBottom: space.sm }}>
            <Text variant="display">{usePassage ? formatRef(passage!) : 'What’s on your heart?'}</Text>
            <Text muted>Ask about a verse, a word, or something you’re walking through. Answers point you back to Scripture.</Text>
            {!usePassage ? <Button title="Scan a passage instead" variant="secondary" icon="camera" size="md" onPress={() => router.push('/bible/scan')} /> : null}
          </View>
        }
        buildContext={buildContext}
      />
      <Modal visible={history} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setHistory(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
          <TopBar title="Conversations" close onBack={() => setHistory(false)} />
          <View style={{ paddingHorizontal: space.xl }}>
            {chats && !chats.length ? <EmptyState icon="chat" title="No conversations yet" /> : null}
            {(chats ?? []).map((c: Chat) => (
              <ListRow
                key={c.id}
                icon={c.scope === 'note' ? 'notes' : c.scope === 'passage' ? 'book' : 'chat'}
                title={c.title}
                subtitle={formatDate(c.updated_at)}
                onPress={() => {
                  setHistory(false);
                  if (c.scope === 'note' && c.scope_id) router.push({ pathname: '/note/[id]', params: { id: c.scope_id } });
                  else {
                    setScoped(false);
                    setChatId(c.id);
                  }
                }}
                right={<IconButton name="trash" label="Delete conversation" size={18} onPress={() => confirm({ title: 'Delete this conversation?', confirmLabel: 'Delete', onConfirm: () => deleteChat(c.id) })} />}
              />
            ))}
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}
