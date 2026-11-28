/** The slice of the Web Audio API Keyleaf uses; both the browser and react-native-audio-api provide it. */
export type AudioParamLike = {
  value: number;
  setValueAtTime(v: number, t: number): unknown;
  linearRampToValueAtTime(v: number, t: number): unknown;
  setTargetAtTime(v: number, t: number, tau: number): unknown;
  cancelScheduledValues(t: number): unknown;
};
export type NodeLike = { connect(dest: NodeLike | AudioDestLike): unknown; disconnect(): unknown };
export type AudioDestLike = object;
export type OscLike = NodeLike & {
  frequency: AudioParamLike;
  type: string;
  setPeriodicWave(w: unknown): void;
  start(t?: number): void;
  stop(t?: number): void;
};
export type GainLike = NodeLike & { gain: AudioParamLike };
export type AudioCtx = {
  currentTime: number;
  state: string;
  destination: AudioDestLike;
  createOscillator(): OscLike;
  createGain(): GainLike;
  createPeriodicWave(real: Float32Array, imag: Float32Array): unknown;
  resume(): Promise<void>;
  suspend(): Promise<void>;
};
