/// <reference types="jest" />
import { canFinish, initialTalk, micShouldBeOn, talkReducer, thinkingStage, type TalkEvent, type TalkState } from '@/src/talk/turnState';

const run = (events: TalkEvent[], s: TalkState = initialTalk({ inputMode: 'handsfree', mode: 'live' })) => events.reduce(talkReducer, s);

describe('turn state (TALK-01, TALK-02, TALK-07, TALK-08)', () => {
  it('opening line, then listening with the mic on', () => {
    const s = run([{ type: 'connected' }]);
    expect(s.phase).toBe('partner');
    expect(micShouldBeOn(s)).toBe(false);
    const l = talkReducer(s, { type: 'partnerDone' });
    expect(l.phase).toBe('listening');
    expect(micShouldBeOn(l)).toBe(true);
  });

  it('the semantic half of patience: an unfinished chunk keeps listening and holds the caption', () => {
    let s = run([{ type: 'connected' }, { type: 'partnerDone' }, { type: 'chunkSent', final: false, at: 1000 }]);
    expect(s.phase).toBe('listening');
    expect(s.inFlight).toBe(1);
    expect(micShouldBeOn(s)).toBe(true);
    s = talkReducer(s, { type: 'incomplete', text: 'I need um' });
    expect(s).toMatchObject({ phase: 'listening', heldText: 'I need um', inFlight: 0 });
    expect(canFinish(s, false)).toBe(true);
    s = talkReducer(s, { type: 'chunkSent', final: false, at: 5000 });
    s = talkReducer(s, { type: 'reply', heardSpeech: true, hasReply: true, learnerText: 'I need um algo para la tos', end: false, at: 6500 });
    expect(s).toMatchObject({ phase: 'partner', heldText: '', learnerTurns: 1 });
  });

  it("I'm done while a chunk is in flight finishes as soon as it returns", () => {
    let s = run([{ type: 'connected' }, { type: 'partnerDone' }, { type: 'chunkSent', final: false, at: 1000 }, { type: 'finishRequested', at: 1200 }]);
    expect(s).toMatchObject({ phase: 'thinking', finishPending: true });
    expect(micShouldBeOn(s)).toBe(false);
    s = talkReducer(s, { type: 'incomplete', text: 'I need' });
    expect(s.phase).toBe('thinking'); // the engine sends the final chunk now
    s = talkReducer(s, { type: 'chunkSent', final: true, at: 1500 });
    expect(s.finishPending).toBe(false);
  });

  it('a click or silence that reached the server goes back to listening', () => {
    const s = run([{ type: 'connected' }, { type: 'partnerDone' }, { type: 'chunkSent', final: false, at: 0 }, { type: 'nothingHeard' }]);
    expect(s).toMatchObject({ phase: 'listening', inFlight: 0, learnerTurns: 0 });
  });

  it('hold to talk records only while holding; standard voice forces it', () => {
    let s = run([{ type: 'connected' }, { type: 'partnerDone' }], initialTalk({ inputMode: 'hold', mode: 'live' }));
    expect(micShouldBeOn(s)).toBe(false);
    s = talkReducer(s, { type: 'holdStart' });
    expect(micShouldBeOn(s)).toBe(true);
    s = talkReducer(s, { type: 'chunkSent', final: true, at: 10 });
    expect(s).toMatchObject({ phase: 'thinking', holding: false });
    expect(initialTalk({ inputMode: 'handsfree', mode: 'standard' }).inputMode).toBe('hold');
    expect(talkReducer(initialTalk({ inputMode: 'hold', mode: 'standard' }), { type: 'inputMode', mode: 'handsfree' }).inputMode).toBe('hold');
  });

  it('mute turns the mic off without leaving listening', () => {
    const s = run([{ type: 'connected' }, { type: 'partnerDone' }, { type: 'mute', on: true }]);
    expect(s.phase).toBe('listening');
    expect(micShouldBeOn(s)).toBe(false);
    expect(canFinish(s, true)).toBe(false);
  });

  it('thinking: dots at 2 s, still at 5 s, retry at 10 s, then offer standard voice', () => {
    let s = run([{ type: 'connected' }, { type: 'partnerDone' }, { type: 'chunkSent', final: true, at: 0 }]);
    expect(thinkingStage(s, 1000)).toBe('none');
    expect(thinkingStage(s, 2500)).toBe('dots');
    expect(thinkingStage(s, 6000)).toBe('still');
    expect(thinkingStage(s, 10_500)).toBe('retry');
    s = talkReducer(s, { type: 'retry', at: 10_500 });
    expect(thinkingStage(s, 12_000)).toBe('none');
    s = talkReducer(s, { type: 'turnFailed', network: false, code: 'model_unavailable', at: 13_000 });
    expect(thinkingStage(s, 13_100)).toBe('offerStandard');
  });

  it('network failure mid-conversation is "lost", and reconnecting starts over', () => {
    let s = run([{ type: 'connected' }, { type: 'partnerDone' }, { type: 'chunkSent', final: true, at: 0 }, { type: 'turnFailed', network: true, code: 'offline', at: 100 }]);
    expect(s).toMatchObject({ phase: 'lost', errorCode: 'offline', inFlight: 0 });
    s = talkReducer(s, { type: 'reconnecting' });
    expect(s.phase).toBe('connecting');
  });

  it('the partner closing the scene ends the conversation after it speaks', () => {
    let s = run([{ type: 'connected' }, { type: 'partnerDone' }, { type: 'chunkSent', final: false, at: 0 }, { type: 'reply', heardSpeech: true, hasReply: true, learnerText: 'Thanks, bye', end: true, at: 1 }]);
    expect(s.phase).toBe('partner');
    s = talkReducer(s, { type: 'partnerDone' });
    expect(s.phase).toBe('ended');
    expect(talkReducer(s, { type: 'connected' }).phase).toBe('ended');
  });

  it('pause and resume return to listening; the daily limit and mode switch', () => {
    let s = run([{ type: 'connected' }, { type: 'partnerDone' }, { type: 'pause' }]);
    expect(s.phase).toBe('paused');
    expect(micShouldBeOn(s)).toBe(false);
    s = talkReducer(s, { type: 'resume' });
    expect(s.phase).toBe('listening');
    s = talkReducer(s, { type: 'limitReached' });
    expect(s.phase).toBe('limit');
    s = talkReducer(s, { type: 'switchMode', mode: 'standard' });
    expect(s).toMatchObject({ phase: 'connecting', mode: 'standard', inputMode: 'hold' });
  });

  it('"You cut me off" goes straight back to listening', () => {
    const s = run([{ type: 'connected' }, { type: 'partnerDone' }, { type: 'chunkSent', final: false, at: 0 }, { type: 'reply', heardSpeech: true, hasReply: true, learnerText: 'I want', end: false, at: 1 }, { type: 'cutMeOff' }]);
    expect(s.phase).toBe('listening');
    expect(micShouldBeOn(s)).toBe(true);
  });

  it("couldn't start", () => {
    expect(run([{ type: 'startFailed', code: 'offline' }])).toMatchObject({ phase: 'failed', errorCode: 'offline' });
  });
});
