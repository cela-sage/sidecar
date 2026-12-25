import { limitAsync, range } from "es-toolkit";

type ReadBytes = () => Promise<ArrayBuffer>;

const PEAKS = 240;
const QUIET = 0.12;
const SAMPLES_A_SECOND = 8000;
const AT_ONCE = 2;

const peakOf = (samples: Float32Array): number => {
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  return peak;
};

// An offline context, since a live one created without a gesture warns in the console.
const samplesOf = async (body: ArrayBuffer): Promise<Float32Array> =>
  (await new OfflineAudioContext(1, 1, SAMPLES_A_SECOND).decodeAudioData(body)).getChannelData(0);

/** How loud a sound is from its start to its end, 0 to 1. A whole sound is decoded in memory for it, so few are at once. */
const of = limitAsync(async (read: ReadBytes): Promise<number[]> => {
  const samples = await samplesOf(await read());
  const step = Math.max(1, Math.floor(samples.length / PEAKS));
  const peaks = range(PEAKS).map((at) => peakOf(samples.subarray(at * step, (at + 1) * step)));
  const top = Math.max(...peaks, Number.EPSILON);
  return peaks.map((peak) => Math.max(QUIET, peak / top));
}, AT_ONCE);

/** The whole sound in as many bars as there is room for, each as tall as its loudest part. */
const fit = (peaks: readonly number[], room: number): number[] => {
  const bars = Math.min(room, peaks.length);
  if (bars < 1) return [];
  return range(bars).map((at) =>
    Math.max(...peaks.slice(Math.floor((at * peaks.length) / bars), Math.floor(((at + 1) * peaks.length) / bars))),
  );
};

/** What stands for a sound that can't be read. */
const FLAT: readonly number[] = range(PEAKS).map(() => QUIET);

export const SoundWave = { FLAT, fit, of };
