import { Pace } from "../../../lib/pace.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { ShellRun } from "../../../shared/types/shell.ts";
import type { Wait, Waited } from "../../../shared/types/wait.ts";
import { mintId } from "../../../shared/utils/text.ts";
import { Waiting } from "../../../shared/utils/wait.ts";
import { Moves } from "../conversation/list/move.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { DELIVERY_WHY } from "../conversation/reach/why.ts";
import { cwdOf } from "../file/tree.ts";
import { Rules } from "../permission/rule.ts";
import { ShellRuns } from "../shell/runs.ts";
import { ShellTold } from "../shell/told.ts";
import { WaitEvents } from "./event.ts";
import { WaitStore } from "./store.ts";

export interface WaitAsked extends Waited {
  key: string;
}

export interface WaitRun {
  key: string;
  command: string;
}

const ID_CHARS = 8;
const TRY_MS = 60_000;
const GIVEN_UP_MS = 24 * 60 * TRY_MS;

const holds = new Map<string, () => void>();
const tries = Pace.tries(TRY_MS);

const hold = (wait: Wait): void => {
  const release = holds.has(wait.id) ? undefined : WaitEvents.hold(wait);
  if (release) holds.set(wait.id, release);
};

const release = ({ id }: Wait): void => {
  holds.get(id)?.();
  holds.delete(id);
};

// Its agent may be asleep, and one that can't be woken now is told a minute later, for a day at most.
const tell = async (key: string, text: string): Promise<boolean> => {
  const sent = await deliver({ key: Moves.latest(key), text });
  if (!sent.delivered) console.error(`[wait] ${key} was not told, because ${DELIVERY_WHY[sent.reason]}`);
  return sent.delivered;
};

const tellOf = async ({ ended, ...wait }: Wait): Promise<void> => {
  if (!ended) return;
  const isTold = (await tell(wait.key, Waiting.textOf(ended))) || Date.now() - ended.at > GIVEN_UP_MS;
  if (isTold) WaitStore.put({ ...wait, ended: { ...ended, isTold } });
};

const settle = (wait: Wait): Wait => {
  const verdict = wait.ended ? undefined : WaitEvents.look(wait);
  if (!verdict) return wait;
  release(wait);
  return WaitStore.put({ ...wait, ended: { ...verdict, at: Date.now() } });
};

/** Looks whether anything waited for has happened, and tells whoever waited until it is heard. */
const check = (): void => {
  for (const wait of WaitStore.all()) {
    if (wait.ended?.isTold) continue;
    const now = settle(wait);
    if (now.ended) void tries.run(now.id, () => tellOf(now));
  }
};

const openOf = ({ key, ...waited }: WaitAsked): Wait | undefined =>
  WaitStore.of(key).find((one) => !one.ended && Waiting.isSame(one, waited));

/** Holds a wait that may be over already, which is told like any other. */
const begin = async (asked: WaitAsked): Promise<Wait> => {
  const { event, key, of } = asked;
  await WaitEvents.open({ event, of });
  const held = openOf(asked);
  if (held) return held;
  const wait = WaitStore.put({ at: Date.now(), event, id: mintId(ID_CHARS), key, of });
  hold(wait);
  check();
  return wait;
};

const run = async ({ command, key }: WaitRun): Promise<ShellRun> => {
  const cwd = cwdOf(key);
  const said = cwd ? await Rules.check({ command, cwd, key }) : undefined;
  if (said?.answered && said.decision === "deny")
    throw new Refusal(`${said.rule ?? "a rule"} in the user's Deny holds this command, so nothing ran`, 2);
  return ShellRuns.press({
    by: "agent",
    command,
    heard: (ended) => tell(key, Waiting.ranOf(ShellTold.of(command, ended).told)),
    key,
  });
};

const listed = (key: string): string[] => [
  ...WaitStore.of(key).flatMap(({ ended, event, id, of }) => (ended ? [] : `${id}  ${event}  ${of}`)),
  ...ShellRuns.of(key).flatMap(({ by, command, id, state }) =>
    by && state === "running" ? `${id}  run  ${command}` : [],
  ),
];

const stop = (key: string, id: string): string => {
  const wait = WaitStore.of(key).find((one) => one.id === id && !one.ended);
  if (wait) {
    release(wait);
    WaitStore.drop(wait);
    return `${wait.event} ${wait.of}`;
  }
  const going = ShellRuns.of(key).find((one) => one.id === id && one.state === "running");
  if (!going) throw new Refusal(`nothing waits as ${id}: sidecar wait lists what does`, 2);
  void ShellRuns.stop(id);
  return going.command;
};

/** What was held when the server went is held again, and a run it took down is told as over. */
const recover = (lost: ShellRun[]): void => {
  for (const wait of WaitStore.all()) if (!wait.ended) hold(wait);
  for (const { by, command, key } of lost)
    if (by === "agent")
      void tell(key, Waiting.ranOf(`Sidecar restarted while \`${command}\` ran, so nobody saw how it ended.`));
  check();
};

export const Waits = { begin, check, listed, of: WaitStore.of, open: WaitEvents.open, recover, run, stop };
