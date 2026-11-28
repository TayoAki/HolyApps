import { useAudioRecorder } from 'expo-audio';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Correction, Scenario, SessionKind } from '@/src/api/contract';
import { api } from '@/src/api/client';
import { BottomSheet } from '@/src/components/BottomSheet';
import { PlayButton } from '@/src/components/common';
import { LearnerCaption, LifelineCardView, PartnerCaption, StuckChip } from '@/src/components/talk/Captions';
import { Stage } from '@/src/components/talk/Stage';
import { SettingsSheet } from '@/src/components/talk/VoiceSettings';
import { catalogueScenario } from '@/src/content/catalogue';
import { characterById } from '@/src/content/characters';
import { nativeNameInUi } from '@/src/content/languages';
import { getDb } from '@/src/db/client';
import { getCustomScenario } from '@/src/db/repo';
import { useT } from '@/src/i18n';
import { formatClock } from '@/src/lib/util';
import { useSettings } from '@/src/store/settings';
import { TURN_RECORDING } from '@/src/talk/audio';
import { ConversationEngine, useTalk, useVad } from '@/src/talk/engine';
import { canFinish, thinkingStage } from '@/src/talk/turnState';
import { ForcedScheme, radius, space, useTheme } from '@/src/theme';
import { Badge, Button, Icon, IconButton, Row, Text } from '@/src/ui';

type Params = { kind?: SessionKind; scenarioId?: string; customId?: string; characterId?: string; topic?: string; mode?: 'live' | 'standard'; inputMode?: 'handsfree' | 'hold'; from?: string };

/** TALK-01 Live voice conversation: a full-screen modal, dark by default. */
export default function ConversationScreen() {
  return (
    <ForcedScheme.Provider value="dark">
      <Conversation />
    </ForcedScheme.Provider>
  );
}

function Conversation() {
  const p = useLocalSearchParams<Params>();
  const ui = useSettings((s) => s.uiLanguage);
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    (async () => {
      if (p.kind === 'free') {
        setScenario(freeTalkScenario(p.characterId ?? 'ana', p.topic));
        return;
      }
      if (p.customId) {
        const sc = await getCustomScenario(await getDb(), p.customId);
        if (sc) setScenario(sc);
        else setMissing(true);
        return;
      }
      const sc = catalogueScenario(p.scenarioId ?? 'pharmacy-cough', ui);
      if (sc) setScenario(sc);
      else setMissing(true);
    })();
  }, [p.kind, p.customId, p.scenarioId, p.characterId, p.topic, ui]);

  const { colors } = useTheme();
  if (missing) {
    router.back();
    return null;
  }
  if (!scenario) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return <Live scenario={scenario} params={p} />;
}

/** SCEN-05: free talk is a scenario with no tasks. */
function freeTalkScenario(characterId: string, topic?: string): Scenario {
  const c = characterById(characterId);
  return {
    id: 'free-talk',
    title: 'Free talk',
    titleNative: '',
    area: 'social',
    setting: `A relaxed conversation with ${c.name}${topic ? ` about ${topic}` : ''}.`,
    settingNative: '',
    partnerRole: 'conversation partner',
    partnerName: c.name,
    characterId: c.id,
    learnerGoal: 'Talk freely and keep the conversation going',
    level: 'A2',
    tasks: [],
    keyPhrases: [
      { en: 'Can you say that again, please?', native: '' },
      { en: 'What do you mean?', native: '' },
      { en: 'How about you?', native: '' },
    ],
    openingLine: topic ? `Hi! I'm ${c.name}. So, tell me about ${topic.toLowerCase()}.` : `Hi! I'm ${c.name}. How's your day going?`,
    openingLineNative: '',
    minutes: 5,
  };
}

function Live({ scenario, params }: { scenario: Scenario; params: Params }) {
  const { colors } = useTheme();
  const t = useT();
  const s = useSettings();
  const recorder = useAudioRecorder(TURN_RECORDING);
  const engineRef = useRef<ConversationEngine | null>(null);
  const ui = useTalk();
  const vad = useVad((v) => v.out);
  const [now, setNow] = useState(Date.now());
  const [sheet, setSheet] = useState<null | 'end' | 'tasks' | 'settings' | 'transcript' | 'type' | 'typeNative' | 'correction' | 'fix'>(null);
  const [correction, setCorrection] = useState<Correction | null>(null);
  const [fixLine, setFixLine] = useState<{ id: string; text: string } | null>(null);
  const [typed, setTyped] = useState('');
  const kind = (params.kind ?? 'scenario') as SessionKind;
  const characterId = kind === 'free' || kind === 'custom' ? (params.characterId ?? scenario.characterId) : scenario.characterId;
  const character = characterById(characterId);
  const lang = nativeNameInUi(s.nativeLanguage, s.uiLanguage);

  useEffect(() => {
    if (params.inputMode) useSettings.getState().set({ inputMode: params.inputMode });
    const engine = new ConversationEngine(recorder, {
      kind,
      scenario,
      characterId,
      mode: params.mode ?? 'live',
      ...(params.topic ? { topic: params.topic } : {}),
      onPaywall: (reason) => router.replace({ pathname: '/paywall', params: { reason } }),
      onTrialUsed: () => router.replace('/onboarding/plan'),
    });
    engineRef.current = engine;
    void engine.start();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') void engine.pause();
      if (st === 'active') void engine.resume();
    });
    return () => {
      sub.remove();
      engine.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const tm = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(tm);
  }, []);

  // TALK-08: retry once at 10 s is handled by the engine; this keeps the labels fresh.
  const stage = thinkingStage(ui.talk, now);

  useEffect(() => {
    if (ui.endedConversationId) {
      router.replace({ pathname: '/recap/[id]', params: { id: ui.endedConversationId, ...(params.from ? { from: params.from } : {}) } });
    }
  }, [ui.endedConversationId, params.from]);

  const e = engineRef.current;
  const partnerLine = [...ui.lines].reverse().find((l) => l.role === 'partner');
  // The learner's last line before the partner's reply (with its correction chip) sits above the
  // reply; what they are saying now sits below it.
  const { prevLearner, learnerLine } = useMemo(() => {
    const idxP = partnerLine ? ui.lines.indexOf(partnerLine) : -1;
    const before = idxP > 0 && ui.lines[idxP - 1]?.role === 'learner' ? ui.lines[idxP - 1] : undefined;
    const after = ui.lines.slice(idxP + 1).find((l) => l.role === 'learner');
    return { prevLearner: before, learnerLine: after };
  }, [ui.lines, partnerLine]);
  const fixTarget = learnerLine ?? prevLearner;

  const talk = ui.talk;
  const currentTask = scenario.tasks.find((x) => !ui.tasksDone.includes(x.id));
  const listening = talk.phase === 'listening';
  const showStuck = listening && !talk.muted && (vad?.showLifelineChip || ui.lifelineRequested || ui.helpOffer);
  const finishable = canFinish(talk, ui.learnerSpoke);
  const remainingSec = ui.maxSessionSec - ui.elapsedMs / 1000;
  const minutesLeftToday = kind !== 'trial' && ui.remainingTodaySec < 300 ? Math.max(0, Math.ceil((ui.remainingTodaySec - ui.elapsedMs / 1000) / 60)) : null;

  let status = '';
  if (talk.phase === 'connecting') status = t('conv.connecting');
  else if (talk.phase === 'partner') status = t('conv.speaking', { name: character.name });
  else if (talk.phase === 'thinking') status = stage === 'still' || stage === 'offerStandard' || stage === 'retry' ? t('conv.stillThinking') : t('conv.thinking');
  else if (listening) {
    if (talk.muted) status = t('conv.muted');
    else if (vad?.takeYourTime) status = t('conv.takeYourTime');
    else if (talk.inputMode === 'hold' && !talk.holding) status = t('conv.hold');
    else if (talk.learnerTurns === 0 && !ui.learnerSpoke) status = t('conv.ready');
    else status = t('conv.listening');
  }

  const endNow = async () => {
    setSheet(null);
    await e?.end('user');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      {/* Top bar: end, the current task, settings (TALK-01, TALK-09) */}
      <View style={styles.top}>
        <IconButton name="close" label={t('conv.endTitle')} onPress={() => (talk.phase === 'failed' ? router.back() : setSheet('end'))} filled />
        {scenario.tasks.length ? (
          <Pressable accessibilityRole="button" onPress={() => setSheet('tasks')} style={[styles.taskPill, { backgroundColor: colors.surface2 }]}>
            <Text variant="caption" numberOfLines={1} style={{ flexShrink: 1, fontWeight: '600', color: colors.ink }}>
              {currentTask ? currentTask.label : t('recap.title')}
            </Text>
            <Text variant="caption" color={colors.accent} style={{ fontWeight: '700' }}>
              {Math.min(ui.tasksDone.length + 1, scenario.tasks.length)}/{scenario.tasks.length}
            </Text>
          </Pressable>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        <IconButton name="gear" label={t('voice.title')} onPress={() => setSheet('settings')} filled />
      </View>
      <Row style={{ justifyContent: 'center', minHeight: 22 }} gap={space.sm}>
        {talk.mode === 'standard' ? <Badge label={t('conv.standard')} tone="muted" /> : null}
        {kind === 'trial' && ui.sessionId ? (
          <Text variant="caption">{t('conv.timeLeft', { time: formatClock(Math.max(0, remainingSec) * 1000) })}</Text>
        ) : ui.sessionId ? (
          <Text variant="mono" color={colors.faint}>
            {formatClock(ui.elapsedMs)}
          </Text>
        ) : null}
        {minutesLeftToday !== null ? <Badge label={t('conv.minutesLeft', { n: minutesLeftToday })} tone="gold" /> : null}
      </Row>

      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.lg, gap: space.lg }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', gap: space.sm, marginTop: space.sm }}>
          <Pressable accessibilityRole="button" accessibilityLabel={talk.phase === 'paused' ? t('conv.paused') : character.name} onPress={() => (talk.phase === 'paused' ? e?.resume() : undefined)}>
            <Stage characterId={characterId} phase={talk.phase} muted={talk.muted} size={150} />
          </Pressable>
          <Text variant="heading">
            {scenario.partnerName || character.name}
            <Text variant="caption"> · {scenario.partnerRole}</Text>
          </Text>
          <Row gap={6} style={{ minHeight: 24 }}>
            {talk.phase === 'thinking' && stage !== 'none' ? <ActivityIndicator size="small" color={colors.muted} /> : null}
            <Text color={vad?.takeYourTime && listening ? colors.accent : colors.muted} style={{ fontWeight: '600' }} accessibilityLiveRegion="polite">
              {status}
            </Text>
          </Row>
          {ui.noisy && listening ? (
            <Text variant="caption" color={colors.gold} center>
              {t('conv.noisy')}
            </Text>
          ) : null}
        </View>

        {talk.phase !== 'connecting' ? (
          <View style={{ gap: space.lg }}>
            {prevLearner ? (
              <LearnerCaption
                line={prevLearner}
                listening={false}
                onPress={() => {
                  setFixLine({ id: prevLearner.id, text: prevLearner.text });
                  setSheet('fix');
                }}
                onCorrection={(c) => {
                  setCorrection(c);
                  setSheet('correction');
                }}
              />
            ) : null}
            <PartnerCaption line={partnerLine} captions={s.captions} onReplay={(slow) => e?.replay(slow)} showCutMeOff={talk.phase === 'partner' && now < ui.cutMeOffUntil} onCutMeOff={() => e?.cutMeOff()} />
            <LearnerCaption
              line={learnerLine}
              listening={listening && ui.learnerSpoke}
              onPress={() => {
                if (!learnerLine) return;
                setFixLine({ id: learnerLine.id, text: learnerLine.text });
                setSheet('fix');
              }}
              onCorrection={(c) => {
                setCorrection(c);
                setSheet('correction');
              }}
            />
          </View>
        ) : (
          <View style={{ alignItems: 'center', gap: space.md }}>
            <Text muted>{scenario.setting}</Text>
            <Button title={t('conv.typeInstead')} variant="ghost" size="md" onPress={() => setSheet('type')} />
          </View>
        )}
      </ScrollView>

      {/* Lifeline card, chips and the stage-specific cards above the controls */}
      <View style={{ paddingHorizontal: space.lg, gap: space.md }}>
        {ui.lifeline ? <LifelineCardView card={ui.lifeline} characterId={characterId} /> : null}
        {showStuck ? (
          <StuckChip lifeline={s.lifeline} requested={ui.lifelineRequested} onPress={() => e?.requestLifeline()} onLongPress={() => setSheet('typeNative')} onHint={() => e?.requestHint()} />
        ) : null}
        {talk.phase === 'thinking' && stage === 'offerStandard' ? (
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <Text variant="bodyStrong">{ui.errorMessage ?? t('conv.stillThinking')}</Text>
            <Row gap={space.sm}>
              {talk.mode === 'live' ? <Button title={t('conv.switchStandard')} size="md" style={{ flex: 1 }} onPress={() => e?.switchToStandard()} /> : null}
              <Button title={t('conv.type')} variant="secondary" size="md" style={{ flex: 1 }} onPress={() => setSheet('type')} />
            </Row>
          </View>
        ) : null}
      </View>

      {/* Bottom bar (TALK-01, TALK-07) */}
      <View style={styles.bottom}>
        {talk.inputMode === 'hold' && listening && !ui.micDenied ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('conv.hold')}
            onPressIn={() => e?.holdStart()}
            onPressOut={() => e?.holdEnd()}
            style={[styles.hold, { backgroundColor: talk.holding ? colors.accent : colors.surface2 }]}>
            <Icon name="mic" size={22} color={talk.holding ? colors.onAccent : colors.ink} />
            <Text variant="bodyStrong" color={talk.holding ? colors.onAccent : colors.ink}>
              {t('conv.hold')}
            </Text>
          </Pressable>
        ) : null}
        <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Control icon={talk.muted ? 'micOff' : 'mic'} label={talk.muted ? t('conv.unmute') : t('conv.mute')} onPress={() => e?.toggleMute()} active={talk.muted} />
          <Control icon="lightbulb" label={t('conv.hint')} onPress={() => e?.requestHint()} active={ui.helpOffer} />
          {finishable ? (
            <Pressable accessibilityRole="button" onPress={() => e?.imDone()} style={[styles.done, { backgroundColor: colors.accent }]}>
              <Icon name="check" size={26} color={colors.onAccent} />
              <Text variant="caption" color={colors.onAccent} style={{ fontWeight: '700' }}>
                {t('conv.done')}
              </Text>
            </Pressable>
          ) : (
            <View style={styles.done} />
          )}
          <Control icon="keyboard" label={t('conv.type')} onPress={() => setSheet('type')} />
          <Control icon="list" label={t('conv.text')} onPress={() => setSheet('transcript')} />
        </Row>
      </View>

      {/* Full-screen states (TALK-08, ACC-03, ACT-04) */}
      {talk.phase === 'failed' ? (
        <Overlay icon="phoneDown" title={t('conv.cantStart')} body={ui.errorMessage ?? undefined} code={talk.errorCode}>
          <Button title={t('common.tryAgain')} onPress={() => e?.reconnect()} />
          <Button title={t('conv.useStandard')} variant="secondary" onPress={() => e?.switchToStandard()} />
          <Button title={t('common.close')} variant="ghost" onPress={() => router.back()} />
        </Overlay>
      ) : talk.phase === 'lost' ? (
        <Overlay icon="refresh" title={t('conv.lost')} code={talk.errorCode}>
          <Button title={t('conv.reconnect')} onPress={() => e?.reconnect()} />
          <Button title={t('conv.endRecap')} variant="secondary" onPress={endNow} />
        </Overlay>
      ) : talk.phase === 'limit' ? (
        <Overlay icon="bolt" title={t('conv.limitTitle')} body={t('conv.limitBody')}>
          <Button title={t('conv.limitContinue')} onPress={() => e?.switchToStandard()} />
          <Button title={t('conv.limitStop')} variant="secondary" onPress={endNow} />
        </Overlay>
      ) : talk.phase === 'paused' ? (
        <Overlay icon="pause" title={t('conv.paused')}>
          <Button title={t('common.continue')} onPress={() => e?.resume()} />
          <Button title={t('conv.endRecap')} variant="ghost" onPress={endNow} />
        </Overlay>
      ) : ui.micDenied && talk.phase === 'listening' && talk.learnerTurns === 0 && !sheet ? (
        <View style={[styles.micCard, { backgroundColor: colors.surface }]}>
          <Text variant="bodyStrong">{t('conv.micOff')}</Text>
          <Row gap={space.sm}>
            {Platform.OS !== 'web' ? <Button title={t('mic.openSettings')} size="md" style={{ flex: 1 }} onPress={() => Linking.openSettings()} /> : null}
            <Button title={t('mic.typeInstead')} variant="secondary" size="md" style={{ flex: 1 }} onPress={() => setSheet('type')} />
          </Row>
        </View>
      ) : null}

      {/* Sheets */}
      <BottomSheet visible={sheet === 'end'} onClose={() => setSheet(null)} title={t('conv.endTitle')} scroll={false}>
        <Button title={t('conv.endRecap')} onPress={endNow} />
        <Button title={t('conv.keep')} variant="secondary" onPress={() => setSheet(null)} />
      </BottomSheet>

      <BottomSheet visible={sheet === 'tasks'} onClose={() => setSheet(null)} title={t('conv.tasks')}>
        {scenario.tasks.map((x) => {
          const done = ui.tasksDone.includes(x.id);
          return (
            <Row key={x.id} gap={space.md} style={{ alignItems: 'flex-start' }}>
              <Icon name={done ? 'checkCircle' : 'circle'} size={22} color={done ? colors.success : colors.faint} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" style={done ? { textDecorationLine: 'line-through', color: colors.muted } : undefined}>
                  {x.label}
                </Text>
                {x.labelNative ? <Text variant="caption">{x.labelNative}</Text> : null}
              </View>
            </Row>
          );
        })}
      </BottomSheet>

      <SettingsSheet visible={sheet === 'settings'} onClose={() => setSheet(null)} onInputMode={(m) => e?.setInputMode(m)} standard={talk.mode === 'standard'} />

      <BottomSheet visible={sheet === 'transcript'} onClose={() => setSheet(null)} title={t('conv.transcript')}>
        {ui.lines.map((l) => (
          <View key={l.id} style={{ gap: 2 }}>
            <Text variant="label">{l.role === 'partner' ? character.name : t('conv.you')}</Text>
            <Row gap={space.sm} style={{ alignItems: 'flex-start' }}>
              <Text style={{ flex: 1 }} color={l.role === 'partner' ? colors.ink : colors.muted}>
                {l.text}
              </Text>
              {l.role === 'partner' ? <PlayButton text={l.text} characterId={characterId} size={14} /> : null}
            </Row>
            {l.role === 'partner' && l.native ? <Text variant="caption">{l.native}</Text> : null}
          </View>
        ))}
      </BottomSheet>

      <BottomSheet visible={sheet === 'type' || sheet === 'typeNative'} onClose={() => setSheet(null)} title={sheet === 'typeNative' ? t('conv.typeInLang', { lang }) : t('conv.type')} scroll={false}>
        <TextInput
          autoFocus
          value={typed}
          onChangeText={setTyped}
          placeholder={sheet === 'typeNative' ? t('conv.typedLangPlaceholder', { lang }) : t('conv.typePlaceholder')}
          placeholderTextColor={colors.faint}
          multiline
          style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.bg }]}
        />
        <Button
          title={t('common.send')}
          icon="send"
          disabled={!typed.trim() || talk.phase === 'partner' || talk.phase === 'thinking' || talk.phase === 'connecting'}
          onPress={() => {
            void e?.sendTyped(typed, sheet === 'typeNative' ? s.nativeLanguage : undefined);
            setTyped('');
            setSheet(null);
          }}
        />
      </BottomSheet>

      <BottomSheet visible={!!ui.hint} onClose={() => e?.closeHint()} title={t('conv.hintTitle')}>
        {ui.hint?.auto ? <Text muted>{t('conv.needIdeas')}</Text> : null}
        {ui.hint?.loading ? <ActivityIndicator color={colors.muted} /> : null}
        {ui.hint?.options.map((o) => (
          <Pressable key={o.en} accessibilityRole="button" onPress={() => e?.useHint(o)} style={[styles.hintRow, { backgroundColor: colors.surface2 }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong">{o.en}</Text>
              {o.native ? <Text variant="caption">{o.native}</Text> : null}
            </View>
            <Icon name="speaker" size={20} color={colors.ink} />
          </Pressable>
        ))}
      </BottomSheet>

      <BottomSheet visible={sheet === 'correction' && !!correction} onClose={() => setSheet(null)} title={t('conv.why')}>
        {correction ? (
          <>
            <Text color={colors.record} style={{ fontSize: 17, textDecorationLine: 'line-through' }}>
              {correction.said}
            </Text>
            <Row gap={space.sm}>
              <Text variant="large" color={colors.success} style={{ flex: 1 }}>
                {correction.better}
              </Text>
              <PlayButton text={correction.better} characterId={characterId} />
            </Row>
            <Text>{correction.whyNative}</Text>
            <Row gap={space.sm}>
              <IconButton name="thumbsUp" label={t('conv.helpful')} onPress={() => setSheet(null)} filled />
              <IconButton
                name="thumbsDown"
                label={t('conv.notHelpful')}
                onPress={() => {
                  api.feedback({ sessionId: ui.sessionId ?? undefined, kind: 'bad_correction', note: `${correction.said} -> ${correction.better}` }).catch(() => {});
                  setSheet(null);
                }}
                filled
              />
              <View style={{ flex: 1 }} />
              <Button title={t('common.gotIt')} size="md" onPress={() => setSheet(null)} />
            </Row>
            <Button
              title={t('conv.notWhatISaid')}
              variant="ghost"
              size="md"
              onPress={() => {
                if (fixTarget) setFixLine({ id: fixTarget.id, text: fixTarget.text });
                setSheet('fix');
              }}
            />
          </>
        ) : null}
      </BottomSheet>

      <BottomSheet visible={sheet === 'fix' && !!fixLine} onClose={() => setSheet(null)} title={t('conv.notWhatISaid')} scroll={false}>
        <Text variant="caption">
          {t('conv.weHeard')} {ui.lines.find((l) => l.id === fixLine?.id)?.text}
        </Text>
        <TextInput
          value={fixLine?.text ?? ''}
          onChangeText={(v) => setFixLine((f) => (f ? { ...f, text: v } : f))}
          placeholder={t('conv.fixPlaceholder')}
          placeholderTextColor={colors.faint}
          multiline
          style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.bg }]}
        />
        <Button
          title={t('common.send')}
          disabled={!fixLine?.text.trim()}
          onPress={() => {
            if (fixLine) void e?.fixMisheard(fixLine.id, fixLine.text.trim());
            setSheet(null);
          }}
        />
      </BottomSheet>
    </SafeAreaView>
  );
}

function Control({ icon, label, onPress, active }: { icon: 'mic' | 'micOff' | 'lightbulb' | 'keyboard' | 'list'; label: string; onPress: () => void; active?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.control, { opacity: pressed ? 0.6 : 1 }]}>
      <View style={[styles.controlIcon, { backgroundColor: active ? colors.goldSoft : colors.surface2 }]}>
        <Icon name={icon} size={20} color={active ? colors.gold : colors.ink} />
      </View>
      <Text variant="caption" numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function Overlay({ icon, title, body, code, children }: { icon: 'phoneDown' | 'refresh' | 'bolt' | 'pause'; title: string; body?: string; code?: string | null; children: React.ReactNode }) {
  const { colors } = useTheme();
  const t = useT();
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay, justifyContent: 'flex-end' }]}>
      <SafeAreaView edges={['bottom']} style={[styles.overlay, { backgroundColor: colors.surface }]}>
        <View style={[styles.overlayIcon, { backgroundColor: colors.surface2 }]}>
          <Icon name={icon} size={26} color={colors.ink} />
        </View>
        <Text variant="title">{title}</Text>
        {body ? <Text muted>{body}</Text> : null}
        <View style={{ gap: space.sm, alignSelf: 'stretch' }}>{children}</View>
        {code ? (
          <Text variant="caption" color={colors.faint}>
            {t('conv.code', { code })}
          </Text>
        ) : null}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingTop: space.sm },
  taskPill: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: 10 },
  bottom: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.sm, gap: space.md },
  hold: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, borderRadius: radius.pill, paddingVertical: 18 },
  control: { alignItems: 'center', gap: 4, width: 62 },
  controlIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  done: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', gap: 2 },
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.md },
  overlay: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl, gap: space.md, alignItems: 'flex-start' },
  overlayIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  micCard: { position: 'absolute', left: space.lg, right: space.lg, bottom: 120, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md, fontSize: 17, minHeight: 90, textAlignVertical: 'top' },
  hintRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.md, padding: space.lg },
});
