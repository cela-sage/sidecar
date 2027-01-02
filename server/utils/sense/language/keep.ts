import { Env } from "../../../../lib/env.ts";
import { Pace } from "../../../../lib/pace.ts";
import { LanguageServers, type LanguageProgram, type LanguageServer } from "./server.ts";

interface Kept {
  server: Promise<LanguageServer>;
  timer?: NodeJS.Timeout;
}

// Each holds a whole project in memory, more than a gigabyte for a large one.
const MOST = 2;
const AGAIN_MS = 60_000;

const kept = new Map<string, Kept>();
const tries = Pace.tries(AGAIN_MS);

const stop = async (key: string): Promise<void> => {
  const one = kept.get(key);
  clearTimeout(one?.timer);
  kept.delete(key);
  tries.clear(key);
  (await one?.server)?.stop();
};

const rest = (key: string, one: Kept): void => {
  clearTimeout(one.timer);
  one.timer = setTimeout(() => void stop(key), Env.sense.idleMs);
  one.timer.unref();
  kept.delete(key);
  kept.set(key, one);
};

/** The language server over a checkout, started on the first ask and stopped once nobody asked for a while. One that broke rests for a minute. */
const at = (root: string, program: LanguageProgram): Promise<LanguageServer> | undefined => {
  const key = `${program.key} ${root}`;
  const held = kept.get(key);
  if (held) {
    rest(key, held);
    return held.server;
  }
  if (!tries.take(key)) return undefined;
  const one: Kept = { server: LanguageServers.start({ onEnd: () => ended(key, one), program, root }) };
  rest(key, one);
  for (const oldest of [...kept.keys()].slice(0, -MOST)) void stop(oldest);
  return one.server;
};

const ended = (key: string, one: Kept): void => {
  if (kept.get(key) !== one) return;
  clearTimeout(one.timer);
  kept.delete(key);
};

export const KeptLanguages = { at };
