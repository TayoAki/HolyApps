import type { SermonAnalysis, TranscriptSegment } from '@/src/api/contract';

/**
 * An original sample sermon (written for this app) so a new subscriber can see a finished
 * note before Sunday. Scripture is referenced, never quoted, like real AI output.
 */
const m = (min: number, sec = 0) => (min * 60 + sec) * 1000;

const transcript: TranscriptSegment[] = [
  { startMs: m(0, 4), endMs: m(0, 40), text: "Good morning, church. Open your Bibles with me to Philippians chapter four. We're going to spend our time in verses four through nine this morning." },
  { startMs: m(0, 40), endMs: m(1, 30), text: "Paul writes this letter from prison. That matters. The man telling us not to be anxious about anything is chained to a Roman guard, not sitting in a garden." },
  { startMs: m(1, 30), endMs: m(2, 40), text: "So when he says rejoice in the Lord always, he isn't describing a mood. He's describing where he has decided to stand." },
  { startMs: m(2, 40), endMs: m(4, 0), text: "Verse six is the one many of us have on the fridge. Be careful for nothing, the King James says. Don't be anxious about anything. But notice it doesn't stop there." },
  { startMs: m(4, 0), endMs: m(5, 20), text: "Paul gives us something to do with the worry. In every thing by prayer and supplication with thanksgiving, let your requests be made known unto God. Every thing. Not just the big things." },
  { startMs: m(5, 20), endMs: m(6, 50), text: "And thanksgiving is not an afterthought. Thanking God for what he has already done is how we remember who we're talking to when we bring him what we're afraid of." },
  { startMs: m(6, 50), endMs: m(8, 30), text: "Then verse seven. The peace of God, which passes all understanding, shall keep your hearts and minds. That word keep is a military word. It means to guard, like a garrison around a city." },
  { startMs: m(8, 30), endMs: m(10, 10), text: "Isaiah twenty-six three says God keeps in perfect peace the one whose mind is stayed on him. Peter tells us to cast all our care on him, because he cares for us. That's first Peter five seven." },
  { startMs: m(10, 10), endMs: m(12, 0), text: "Here's the big idea for this morning: peace is not the absence of trouble. Peace is the presence of a guard. God doesn't always remove the siege. He stations himself at the gate." },
  { startMs: m(12, 0), endMs: m(14, 10), text: "Verse eight tells us what to think about. Whatsoever things are true, honest, just, pure, lovely, of good report. Anxiety usually starts with a story we tell ourselves that isn't true yet." },
  { startMs: m(14, 10), endMs: m(16, 0), text: "Jesus said the same thing in Matthew six thirty-four. Take no thought for the morrow. Tomorrow has its own trouble, and God will be there tomorrow too." },
  { startMs: m(16, 0), endMs: m(18, 20), text: "And verse nine: those things which ye have learned, and received, and heard, and seen in me, do. Peace is practised. It grows when we put what we've heard into motion." },
  { startMs: m(18, 20), endMs: m(20, 30), text: "So this week, three things. Name the worry out loud to God. Thank him for one specific thing he has already done. And choose one true thing to think about when the old story starts again." },
  { startMs: m(20, 30), endMs: m(22, 10), text: "Jesus said in John fourteen twenty-seven, peace I leave with you, my peace I give unto you. Not as the world gives. Let's pray." },
];

const analysis: SermonAnalysis = {
  title: 'Peace That Guards',
  bigIdea: "Peace isn't the absence of trouble. It's the presence of a guard: when we bring every worry to God with thanksgiving, his peace stands watch over our hearts and minds.",
  keyPoints: [
    { text: 'Paul wrote "rejoice always" from prison. Joy is where you choose to stand, not a mood.', startMs: m(1, 30) },
    { text: 'Prayer gives worry somewhere to go: every thing, with thanksgiving.', startMs: m(4, 0) },
    { text: '"Keep" means to guard like a garrison. God stations himself at the gate even when the siege stays.', startMs: m(6, 50) },
    { text: "Anxiety often starts with a story that isn't true yet. Think on what is true.", startMs: m(12, 0) },
    { text: 'Peace is practised: do what you have learned and heard.', startMs: m(16, 0) },
  ],
  scripture: [
    { ref: { book: 50, chapter: 4, verseStart: 4, verseEnd: 9 }, note: "The main passage: Paul's instructions on joy, prayer and peace.", startMs: m(0, 4) },
    { ref: { book: 50, chapter: 4, verseStart: 6, verseEnd: 7 }, note: 'Bring every request to God with thanksgiving; his peace will guard you.', startMs: m(2, 40) },
    { ref: { book: 23, chapter: 26, verseStart: 3, verseEnd: 3 }, note: 'Perfect peace for the mind stayed on God.', startMs: m(8, 30) },
    { ref: { book: 60, chapter: 5, verseStart: 7, verseEnd: 7 }, note: 'Cast all your care on him because he cares for you.', startMs: m(8, 30) },
    { ref: { book: 40, chapter: 6, verseStart: 34, verseEnd: 34 }, note: "Don't borrow trouble from tomorrow.", startMs: m(14, 10) },
    { ref: { book: 43, chapter: 14, verseStart: 27, verseEnd: 27 }, note: 'Jesus gives a peace unlike the world gives.', startMs: m(20, 30) },
  ],
  application: [
    'Name one specific worry out loud to God this week instead of rehearsing it.',
    'Before each request, thank God for one thing he has already done.',
    "When the old story starts, replace it with one true thing from Philippians 4:8.",
  ],
  questions: [
    'Where are you waiting for the siege to lift before you let yourself feel peace?',
    'What would it look like to bring "every thing" to God, including the small worries?',
    "Which story are you telling yourself right now that isn't true yet?",
  ],
  prayer:
    'Father, you know what I carry into this week. I bring it to you now, every part of it. Thank you for the ways you have already been faithful. Guard my heart and my mind with your peace, and teach me to think on what is true. In Jesus’ name, amen.',
  flashcards: [
    { type: 'scripture', front: 'Philippians 4:6', back: '', ref: { book: 50, chapter: 4, verseStart: 6, verseEnd: 6 }, sourceStartMs: m(2, 40) },
    { type: 'scripture', front: 'Philippians 4:7', back: '', ref: { book: 50, chapter: 4, verseStart: 7, verseEnd: 7 }, sourceStartMs: m(6, 50) },
    { type: 'scripture', front: 'Isaiah 26:3', back: '', ref: { book: 23, chapter: 26, verseStart: 3, verseEnd: 3 }, sourceStartMs: m(8, 30) },
    { type: 'point', front: 'What does "keep" mean in Philippians 4:7?', back: 'To guard, like a garrison stationed around a city.', sourceStartMs: m(6, 50) },
    { type: 'point', front: 'Where was Paul when he wrote "rejoice in the Lord always"?', back: 'In prison, chained to a Roman guard.', sourceStartMs: m(0, 40) },
    { type: 'point', front: 'What is the big idea of this sermon?', back: "Peace isn't the absence of trouble; it's the presence of a guard.", sourceStartMs: m(10, 10) },
    { type: 'apply', front: 'A worry keeps coming back at night. What do you do?', back: 'Name it to God, thank him for one thing he has done, and think on one true thing.', sourceStartMs: m(18, 20) },
    { type: 'apply', front: 'You catch yourself imagining the worst about tomorrow.', back: "Remember Matthew 6:34: tomorrow has its own trouble, and God will be there too.", sourceStartMs: m(14, 10) },
  ],
  quiz: [
    { question: 'Where was Paul when he wrote Philippians?', choices: ['In Jerusalem', 'In prison', 'On a ship', 'In Corinth'], answerIndex: 1, explanation: 'The pastor stressed that Paul wrote about joy while chained to a guard.', sourceStartMs: m(0, 40) },
    { question: 'According to the sermon, what should come with our requests?', choices: ['Fasting', 'Thanksgiving', 'Silence', 'Confession'], answerIndex: 1, explanation: 'Philippians 4:6: by prayer and supplication with thanksgiving.', sourceStartMs: m(4, 0) },
    { question: 'The word "keep" in verse 7 is compared to…', choices: ['A lock', 'A garrison guarding a city', 'A shepherd', 'A wall'], answerIndex: 1, explanation: 'It is a military word meaning to guard.', sourceStartMs: m(6, 50) },
    { question: 'Which verse says God keeps in perfect peace the mind stayed on him?', choices: ['Isaiah 26:3', 'Psalm 23:1', 'John 3:16', 'Romans 8:28'], answerIndex: 0, explanation: 'The pastor cited Isaiah 26:3.', sourceStartMs: m(8, 30) },
    { question: 'What is the first of the three things to do this week?', choices: ['Read a psalm', 'Name the worry out loud to God', 'Fast one meal', 'Call a friend'], answerIndex: 1, explanation: 'Name it, thank him for something, then think on something true.', sourceStartMs: m(18, 20) },
  ],
  weekPlan: [
    { day: 1, kind: 'verse', title: 'Key verse', body: 'Read Philippians 4:6–7 slowly twice. Then review two cards from Sunday.', ref: { book: 50, chapter: 4, verseStart: 6, verseEnd: 7 } },
    { day: 2, kind: 'point', title: 'The guard at the gate', body: 'Peace is the presence of a guard, not the absence of trouble.', question: 'Where do you need God to stand guard today?' },
    { day: 3, kind: 'deeper', title: 'Go deeper', body: 'Read Isaiah 26:1–4. Notice what the city is trusting in.', ref: { book: 23, chapter: 26, verseStart: 1, verseEnd: 4 } },
    { day: 4, kind: 'apply', title: 'Live it out', body: 'Did you name a worry to God this week? If not, do it now in one sentence.', question: 'What happened when you did?' },
    { day: 5, kind: 'pray', title: 'Pray it', body: "Pray Sunday's prayer, adding one thing you're thankful for." },
    { day: 6, kind: 'recap', title: 'Recap', body: "Take Sunday's five-question quiz and get ready for tomorrow." },
  ],
  context: 'sermon',
  language: 'en',
};

export const SAMPLE = {
  preacher: 'Pastor Sample',
  church: 'Sample sermon',
  durationMs: m(22, 10),
  transcript,
  analysis,
};
