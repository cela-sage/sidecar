import { sortBy, uniq } from "es-toolkit";
import { Pace } from "../../../lib/pace.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { ShellRun } from "../../../shared/types/shell.ts";
import type { Reminder, Wait, Waited } from "../../../shared/types/wait.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { mintId } from "../../../shared/utils/text.ts";
import { Waiting } from "../../../shared/utils/wait.ts";
import { Moves } from "../conversation/list/move.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { DELIVERY_WHY } from "../conversation/reach/why.ts";
import { cwdOf } from "../file/tree.ts";
import { Rules } from "../permission/rule.ts";
import { ShellRuns } from "../shell/runs.ts";
import { ShellTold } from "../shell/told.ts";
import { Seating } from "../team/seating.ts";
import { WaitDate } from "./date.ts";
import { WaitEvents } from "./event.ts";
import { WaitHeir } from "./heir.ts";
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
  const heir = WaitHeir.of(wait.key);
  const text = Waiting.textOf({ ...ended, about: wait.about, isInherited: !!heir });
  const isTold = (await tell(heir ?? wait.key, text)) || Date.now() - ended.at > GIVEN_UP_MS;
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

/** Whoever has yet to hear of what it waits for. */
const waiting = (): string[] =>
  uniq(WaitStore.all().flatMap(({ ended, key }) => (ended?.isTold ? [] : [Moves.latest(key)])));

const openOf = ({ key, ...waited }: WaitAsked): Wait | undefined =>
  WaitStore.of(key).find((one) => !one.ended && Waiting.isSame(one, waited) && one.about === waited.about);

/** Holds a wait that may be over already, which is told like any other. */
const begin = async (asked: WaitAsked): Promise<Wait> => {
  const { about, event, key, of } = asked;
  if (event === "date.comes" && Seating.of(key)?.role === "OA")
    throw new Refusal("you go home once this job is done, so give the date to your lead with your result", 2);
  await WaitEvents.open({ about, event, of });
  const held = openOf(asked);
  if (held) return held;
  const wait = WaitStore.put({ at: Date.now(), event, id: mintId(ID_CHARS), key, of, ...filled({ about }) });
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
  ...WaitStore.of(key).flatMap(({ about, ended, event, id, of }) =>
    ended ? [] : [id, event, of, ...(about ? [about] : [])].join("  "),
  ),
  ...ShellRuns.of(key).flatMap(({ by, command, id, state }) =>
    by && state === "running" ? `${id}  run  ${command}` : [],
  ),
];

/** What comes back to an agent on a day, a decision too, nearest first. */
const reminders = (): Reminder[] =>
  sortBy(
    WaitStore.all().flatMap(({ about, ended, event, id, key, of }) => {
      if (ended || event !== "date.comes" || !about) return [];
      const teller = WaitHeir.of(key) ?? Moves.latest(key);
      const { project } = Seating.of(teller) ?? {};
      return [{ about, at: WaitDate.dateOf(of).getTime(), id, key: teller, ...filled({ project }) }];
    }),
    ["at"],
  );

const drop = (wait: Wait): string => {
  release(wait);
  WaitStore.drop(wait);
  return `${wait.event} ${wait.of}`;
};

/** The user takes one back, whichever agent holds it. */
const forget = (id: string): string => {
  const wait = WaitStore.all().find((one) => one.id === id && !one.ended);
  if (!wait) throw new Refusal("it came back already", 2);
  return drop(wait);
};

const stop = (key: string, id: string): string => {
  const wait = WaitStore.of(key).find((one) => one.id === id && !one.ended);
  if (wait) return drop(wait);
  const going = ShellRuns.of(key).find((one) => one.id === id && one.state === "running");
  if (!going) throw new Refusal(`nothing waits as ${id}, and \`list\` shows what does`, 2);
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

export const Waits = {
  begin,
  check,
  forget,
  listed,
  named: WaitEvents.named,
  of: WaitStore.of,
  open: WaitEvents.open,
  recover,
  reminders,
  run,
  stop,
  waiting,
};
