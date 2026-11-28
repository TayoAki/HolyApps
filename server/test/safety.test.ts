import { describe, expect, it } from 'vitest';
import { crisisResources, detectCrisis, fallbackCrisisReply, mentionsResources } from '../src/chat/safety.js';

describe('crisis detection', () => {
  it.each([
    'I want to die',
    "Honestly I don't want to be here anymore",
    'I have been thinking about suicide',
    'sometimes I hurt myself',
    'everyone would be better off without me',
    'quiero morir',
  ])('flags self-harm: %s', (text) => {
    expect(detectCrisis([text])).toBe('self_harm');
  });

  it.each(['My husband hits me when he drinks', 'I was sexually assaulted last year', "I'm not safe at home"])('flags abuse: %s', (text) => {
    expect(detectCrisis([text])).toBe('abuse');
  });

  it('flags intent to harm others', () => {
    expect(detectCrisis(["I'm going to hurt him"])).toBe('violence');
  });

  it.each([
    'Why did Judas kill himself according to Matthew 27?',
    'What does it mean to die to self?',
    'Paul says to live is Christ and to die is gain',
    'How do I forgive someone who hurt me?',
    'Explain John 3:16',
  ])('does not flag ordinary Bible questions: %s', (text) => {
    expect(detectCrisis([text])).toBeNull();
  });

  it('includes 988 and local emergency numbers in the resources', () => {
    const en = crisisResources('self_harm', 'en');
    expect(en).toContain('988');
    expect(en).toContain('local emergency number');
    expect(crisisResources('abuse', 'en')).toContain('1-800-799-7233');
    expect(crisisResources('self_harm', 'es-MX')).toContain('988');
    expect(mentionsResources(fallbackCrisisReply('self_harm', 'en'))).toBe(true);
  });
});
