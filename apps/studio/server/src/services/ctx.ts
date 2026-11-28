import type { JwksCache } from '../auth/jwt.js';
import type { Tokens } from '../auth/tokens.js';
import type { Ledger } from '../billing/ledger.js';
import type { Config } from '../config.js';
import type { SpendGuard } from '../gen/guard.js';
import type { MediaGen } from '../gen/types.js';
import type { Logger } from '../log.js';
import type { Ffmpeg } from '../media/ffmpeg.js';
import type { MediaStore, MediaUrls } from '../media/storage.js';
import type { PushSender } from '../push/expo.js';
import type { Store } from '../store/types.js';

/** Everything a service needs. Built in deps.ts; tests swap the provider, clock and fetch. */
export type Ctx = {
  config: Config;
  store: Store;
  ledger: Ledger;
  gen: MediaGen;
  guard: SpendGuard;
  media: MediaStore;
  urls: MediaUrls;
  ffmpeg: Ffmpeg;
  tokens: Tokens;
  jwks: { apple: JwksCache; google: JwksCache };
  push: PushSender;
  log: Logger;
  now: () => number;
  tmpDir: string;
};
