import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';

import { OnboardingFrame, OptionCard } from '@/src/components/OnboardingFrame';
import type { Answers, ChurchFrequency, Familiarity, Goal, NoteHabit } from '@/src/store/settings';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Icon, type IconName, Row, Text } from '@/src/ui';

type Option<T extends string | number> = { value: T; label: string; detail?: string; icon?: IconName };

type Question =
  | { key: 'churchFrequency'; title: string; options: Option<ChurchFrequency>[]; react: Partial<Record<ChurchFrequency, string>> }
  | { key: 'noteHabit'; title: string; options: Option<NoteHabit>[]; react: Partial<Record<NoteHabit, string>> }
  | { key: 'goals'; title: string; options: Option<Goal>[]; multi: true }
  | { key: 'familiarity'; title: string; options: Option<Familiarity>[]; react: Partial<Record<Familiarity, string>> }
  | { key: 'tradition'; title: string; options: Option<string>[] }
  | { key: 'dailyMinutes'; title: string; options: Option<2 | 5 | 10>[] };

const QUESTIONS: Question[] = [
  {
    key: 'churchFrequency',
    title: 'How often are you at church?',
    options: [
      { value: 'weekly', label: 'Every week', icon: 'church' },
      { value: 'few_month', label: '2–3 times a month', icon: 'calendar' },
      { value: 'occasionally', label: 'Now and then', icon: 'moon' },
      { value: 'online', label: 'Mostly online', detail: 'Livestream, YouTube or podcasts', icon: 'link' },
    ],
    react: {
      weekly: 'Every Sunday is something worth keeping. We’ll help you keep it.',
      online: 'Perfect. Paste the livestream link and your notes are ready in minutes.',
      occasionally: 'No pressure. Even one sermon a month can shape a whole month.',
    },
  },
  {
    key: 'noteHabit',
    title: 'How do you keep sermon notes today?',
    options: [
      { value: 'paper', label: 'Paper notebook', icon: 'pencil' },
      { value: 'notes_app', label: 'A notes app', icon: 'notes' },
      { value: 'margins', label: 'In my Bible’s margins', icon: 'book' },
      { value: 'listen', label: 'I just listen', icon: 'speaker' },
    ],
    react: {
      paper: 'Keep your pen. We’ll add a full transcript with every verse linked.',
      listen: 'Then you’ll love this: just listen, we’ll take the notes.',
      notes_app: 'You can type while recording. Every line gets a timestamp.',
      margins: 'Your margin notes, plus everything you didn’t have room for.',
    },
  },
  {
    key: 'goals',
    title: 'What do you want from Sunday’s sermon?',
    multi: true,
    options: [
      { value: 'remember', label: 'Remember what I heard', icon: 'bookmark' },
      { value: 'grow', label: 'Grow in my faith', icon: 'heart' },
      { value: 'study', label: 'Study the Bible deeper', icon: 'book' },
      { value: 'share', label: 'Share it with my group', icon: 'people' },
    ],
  },
  {
    key: 'familiarity',
    title: 'How well do you know the Bible?',
    options: [
      { value: 'new', label: 'I’m just starting' },
      { value: 'some', label: 'I know some parts' },
      { value: 'well', label: 'I know it well' },
    ],
    react: {
      new: 'We’ll explain context and words as you go. No question is too small.',
      well: 'We’ll go deeper with cross-references and key words.',
    },
  },
  {
    key: 'tradition',
    title: 'What’s your church background?',
    options: [
      { value: 'non_denominational', label: 'Non-denominational' },
      { value: 'baptist', label: 'Baptist' },
      { value: 'catholic', label: 'Catholic' },
      { value: 'pentecostal', label: 'Pentecostal or charismatic' },
      { value: 'methodist', label: 'Methodist or Wesleyan' },
      { value: 'reformed', label: 'Presbyterian or Reformed' },
      { value: 'lutheran', label: 'Lutheran' },
      { value: 'anglican', label: 'Anglican or Episcopal' },
      { value: 'orthodox', label: 'Orthodox' },
      { value: 'other', label: 'Other' },
      { value: 'prefer_not', label: 'Prefer not to say' },
    ],
  },
  {
    key: 'dailyMinutes',
    title: 'How much time can you give on weekdays?',
    options: [
      { value: 2, label: '2 minutes', detail: 'A verse and a few review cards' },
      { value: 5, label: '5 minutes', detail: 'Verse, short teaching and prayer' },
      { value: 10, label: '10 minutes', detail: 'Add a passage study' },
    ],
  },
];

export default function Quiz() {
  const { colors } = useTheme();
  const { answers, set, shareTraditionWithAI } = useSettings();
  const [i, setI] = useState(0);
  const [reaction, setReaction] = useState<string | null>(null);
  const fade = useRef(new Animated.Value(0)).current;
  const q = QUESTIONS[i];

  useEffect(() => {
    setReaction(null);
  }, [i]);

  useEffect(() => {
    if (!reaction) return;
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }).start();
  }, [reaction, fade]);

  const next = () => (i < QUESTIONS.length - 1 ? setI(i + 1) : router.push('/onboarding/week'));
  const setAnswer = (patch: Partial<Answers>) => set({ answers: { ...answers, ...patch } });

  const pickSingle = (value: string | number) => {
    setAnswer({ [q.key]: value } as Partial<Answers>);
    const r = 'react' in q ? (q.react as Record<string, string>)[String(value)] : undefined;
    if (r) {
      setReaction(r);
      setTimeout(next, 1700);
    } else {
      setTimeout(next, 250);
    }
  };

  const isMulti = 'multi' in q;
  const goals = answers.goals ?? [];

  return (
    <OnboardingFrame
      progress={(4 + i) / 12}
      onBack={() => (i ? setI(i - 1) : router.back())}
      footer={
        isMulti ? (
          <Button title={goals.length ? 'Continue' : 'Pick at least one'} disabled={!goals.length} onPress={next} />
        ) : q.key === 'tradition' ? (
          <Text variant="caption" center>
            Stays on your phone. Used only to make your experience feel familiar.
          </Text>
        ) : undefined
      }>
      <Text variant="display">{q.title}</Text>
      {isMulti ? <Text muted>Choose all that apply.</Text> : null}
      <View style={{ gap: space.sm }}>
        {q.options.map((o) => {
          const selected = isMulti ? goals.includes(o.value as Goal) : (answers as Record<string, unknown>)[q.key] === o.value;
          return (
            <OptionCard
              key={String(o.value)}
              label={o.label}
              detail={o.detail}
              icon={o.icon}
              selected={selected}
              onPress={() => {
                if (isMulti) {
                  const g = o.value as Goal;
                  setAnswer({ goals: goals.includes(g) ? goals.filter((x) => x !== g) : [...goals, g] });
                } else pickSingle(o.value);
              }}
            />
          );
        })}
      </View>
      {q.key === 'tradition' && answers.tradition && answers.tradition !== 'prefer_not' ? (
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: shareTraditionWithAI }}
          onPress={() => set({ shareTraditionWithAI: !shareTraditionWithAI })}
          style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
          <Icon name={shareTraditionWithAI ? 'checkCircle' : 'info'} color={shareTraditionWithAI ? colors.accent : colors.faint} />
          <Text variant="caption" style={{ flex: 1 }}>
            Let Ask use my background to phrase answers (optional, off by default)
          </Text>
        </Pressable>
      ) : null}
      {reaction ? (
        <Animated.View style={{ opacity: fade }}>
          <Row gap={space.md} style={{ backgroundColor: colors.accentSoft, borderRadius: radius.lg, padding: space.lg, alignItems: 'flex-start' }}>
            <Icon name="sparkles" size={18} color={colors.accent} />
            <Text style={{ flex: 1 }}>{reaction}</Text>
          </Row>
        </Animated.View>
      ) : null}
    </OnboardingFrame>
  );
}
