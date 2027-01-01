import { Refusal } from "../../../lib/refusal.ts";
import { errorText } from "../../../lib/text.ts";
import type { PressOutcome, PressRecord } from "../../../shared/types/press.ts";
import type { PullState } from "../../../shared/types/pull.ts";
import { filled } from "../../../shared/utils/filled.ts";
import {
  PressButtons,
  PressControls,
  PressSays,
  type PressButton,
  type PressButtonsCard,
  type PressDeed,
  type PressValues,
} from "../../../shared/utils/press/index.ts";
import { PullLooks } from "../pull.ts";
import { ShellRuns, type ShellEnded } from "../shell/runs.ts";
import { ShellTold, type ShellDone } from "../shell/told.ts";
import { PressSettle, type PressContext } from "./settle.ts";
import { PressStore } from "./store.ts";
import { PressTell, type PressAnswer } from "./tell.ts";
import { PressTickets } from "./ticket.ts";

type Context = PressContext<PressButtonsCard>;
type Kind = PressDeed["kind"];

interface Work {
  button: PressButton;
  context: Context;
  values: PressValues;
}

interface Ended extends Pick<PressOutcome, "line" | "state"> {
  told: string[];
}

type Ways = { [K in Kind]?: (deed: Extract<PressDeed, { kind: K }>, work: Work) => Promise<ShellDone> };

const LONGEST = 2000;
const PULLED: Partial<Record<PullState, string>> = { closed: "Closed", merged: "Merged" };

const now = (): string => new Date().toISOString();

const mark = ({ context: { spot } }: Work, patch: Partial<PressOutcome>): PressRecord => {
  const held = PressStore.of(spot).card ?? { state: "running", at: now(), line: "" };
  return PressStore.write({ ...spot, slot: "card", outcome: { ...held, ...patch } });
};

class Failed extends Refusal {
  readonly told: string;
  constructor({ line, told }: ShellDone) {
    super(line);
    this.told = told;
  }
}

const run = ({ command }: Extract<PressDeed, { kind: "run" }>, work: Work): Promise<ShellDone> =>
  new Promise((resolve, reject) => {
    const { spot } = work.context;
    const heard = (ended: ShellEnded): Promise<boolean> => {
      const done = ShellTold.of(command, ended);
      if (ended.exit) reject(new Failed(done));
      else resolve(done);
      return Promise.resolve(true);
    };
    const { id } = ShellRuns.press({
      command,
      heard,
      key: spot.conversation,
      message: PressStore.keyOf(spot),
      values: work.values,
    });
    mark(work, { run: id });
  });

const WAYS: Ways = {
  pull: async ({ act, of }) => {
    const { state, title } = await PullLooks.act(of, act);
    const line = PULLED[state] ?? "GitHub merges it once its checks pass";
    return { line, told: `${of}, “${title}”: ${line.toLowerCase()}.` };
  },
  run,
  ticket: async (deed, { context }) => {
    const action =
      deed.act === "create"
        ? { act: deed.act, in: deed.in, title: deed.title }
        : { act: deed.act, ticket: deed.ticket };
    const { line, ticket } = await PressTickets.carry(context, action);
    return { line, told: `Ticket ${ticket ?? ""}: ${line}.` };
  },
};

const carryOut = <K extends Kind>(
  deed: Extract<PressDeed, { kind: K }>,
  work: Work,
): Promise<ShellDone> | undefined => {
  const kind: K = deed.kind;
  return WAYS[kind]?.(deed, work);
};

const servedOf = ({ deeds }: PressButton): PressDeed[] =>
  deeds
    .filter(({ kind }) => WAYS[kind])
    .toSorted((one, other) => Number(other.kind === "run") - Number(one.kind === "run"));

const wordsOf = (values: PressValues): string[] =>
  Object.entries(values).map(([name, value]) => (value.includes("\n") ? `${name}:\n${value}` : `${name}: ${value}`));

const answerOf = ({ button, values }: Work, told: string[] = []): PressAnswer => {
  const words = PressButtons.deed(button, "tell")?.words;
  const more = [...wordsOf(values), ...told].join("\n");
  return {
    about: PressButtons.aboutOf(button),
    said: words ? PressButtons.fill(words, values) : button.label,
    ...filled({ more }),
    hasResult: !!told.length,
  };
};

// Waking an agent takes a while, so how it went stands in the chat before the agent hears it.
const end = async (work: Work, { told, ...patch }: Ended): Promise<void> => {
  const { context } = work;
  const at = now();
  mark(work, { ...patch, at });
  await PressTell.answer(context, answerOf(work, told)).catch((error: unknown) => {
    console.error("[press] an agent was not told how a press went", error);
    if (PressStore.of(context.spot).card?.at === at)
      mark(work, { line: `${patch.line}, but ${context.name} wasn't told` });
  });
};

// What a failed press had done stays done, so pressing it again goes on from there.
const work = async (one: Work, from: number): Promise<void> => {
  const deeds = servedOf(one.button);
  const told: string[] = [];
  let first = "";
  for (const [at, deed] of deeds.entries()) {
    if (at < from) continue;
    try {
      const done = await carryOut(deed, one);
      told.push(done?.told ?? "");
      first ||= done?.line ?? "";
      mark(one, { did: at + 1 });
    } catch (error) {
      if (!(error instanceof Refusal)) console.error("[press] a press failed", error);
      const why = error instanceof Failed ? error.told : `It failed: ${errorText(error)}.`;
      return end(one, { line: errorText(error), state: "failed", told: [...told, why] });
    }
  }
  return end(one, { line: first, state: "done", told });
};

const start = (one: Work): PressRecord => {
  const { spot } = one.context;
  const was = PressStore.of(spot).card;
  if (!PressSettle.isOpen(PressStore.of(spot), "card"))
    throw new Refusal("this was pressed already, so nothing was done again", 2);
  const did = was?.said === one.button.label ? (was.did ?? 0) : 0;
  const { button, values } = one;
  const begun: PressOutcome = { state: "running", at: now(), line: "On it", said: button.label, did, values };
  PressStore.write({ ...spot, slot: "card", outcome: begun });
  void work(one, did);
  return PressStore.of(spot);
};

// The page sends what stands in the controls, and only what one could hold is taken.
const valuesOf = ({ ask, reply }: Context, button: PressButton): PressValues => {
  const given = ask.values ?? {};
  const controls = PressControls.of(reply.nodes);
  const isDrawn = PressButtons.isDrawn(button, reply.text);
  for (const [name, value] of Object.entries(given)) {
    const control = controls.find((one) => one.name === name);
    if (control ? !PressControls.isHeld(control, value) : !isDrawn || value.length > LONGEST)
      throw new Refusal(`“${name}” can't be “${value.slice(0, 40)}”, so nothing was done`, 2);
  }
  return { ...Object.fromEntries(controls.map(({ name, value }) => [name, value])), ...given };
};

const press = async (context: Context): Promise<PressRecord> => {
  const { ask, card, spot } = context;
  if (ask.act === "no") {
    const record = await PressSettle.declined(spot);
    const about = card.buttons.map(PressButtons.aboutOf).join(", ");
    PressTell.heard(context, { about, said: PressSays.NO });
    return record;
  }
  const button = card.buttons.find(({ label }) => label === ask.pick);
  if (!button) throw new Refusal("this message has no such button, so nothing was done", 2);
  const one: Work = { button, context, values: valuesOf(context, button) };
  if (PressButtons.isServed(button)) return start(one);
  return PressSettle.settle(spot, {
    slot: "card",
    said: button.label,
    run: async () => {
      await PressTell.answer(context, answerOf(one));
      return { line: button.label, values: one.values };
    },
  });
};

export const PressWork = { press };
