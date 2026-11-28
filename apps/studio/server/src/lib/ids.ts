import { randomBytes } from 'node:crypto';

const ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz';

/** Sortable-ish random id: a prefix, a base32 timestamp and 12 random characters. */
export function newId(prefix: string, now = Date.now()): string {
  let t = now;
  let ts = '';
  for (let i = 0; i < 9; i++) {
    ts = ALPHABET[t % 32] + ts;
    t = Math.floor(t / 32);
  }
  const bytes = randomBytes(12);
  let rnd = '';
  for (const b of bytes) rnd += ALPHABET[b % 32];
  return `${prefix}_${ts}${rnd}`;
}
