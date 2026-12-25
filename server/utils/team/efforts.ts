import z from "zod";
import { Control, type ControlAction, type EffortLevel } from "../../../hooks/conversation/control.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { Documents } from "../../db/documents.ts";
import { Moves } from "../conversation/list/move.ts";
import { Presences } from "../conversation/list/presence.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { Seats } from "./seats.ts";

const KIND = "lent-effort";
const Lent = z.object({ isOver: z.boolean().optional() });

const LENDABLE: readonly EffortLevel[] = ["low", "medium", "high"];

const isLendable = (effort: string): boolean => LENDABLE.some((one) => one === effort);

const levelOf = (effort: string): EffortLevel => {
  if (Control.isLevel(effort)) return effort;
  throw new Refusal(`${effort} is no effort level`, 2);
};

const lentTo = (given: string): string | undefined => {
  const key = Moves.latest(given);
  return Documents.all(KIND, Lent).find((one) => Moves.latest(one.key) === key)?.key;
};

const forget = (given: string): void => {
  const held = lentTo(given);
  if (held) Documents.drop(KIND, held);
};

const send = async (key: string, level: EffortLevel | "auto"): Promise<void> => {
  const ask: ControlAction = { do: "effort", level };
  const sent = await deliver({ key, text: JSON.stringify(ask) });
  if (!sent.delivered) throw new Refusal(`${key} took no effort, because ${sent.reason}`, 2);
};

// What a raise gives stays until the seat changes, so nothing lent before it is taken back over it.
const raise = async (key: string, effort: string): Promise<void> => {
  await send(key, levelOf(effort));
  forget(key);
};

const lend = async (key: string, effort: string): Promise<void> => {
  await send(key, levelOf(effort));
  forget(key);
  Documents.put({ kind: KIND, key, value: {} });
};

/** The task it was lent for is over, so the next sweep takes it back. */
const end = (given: string): void => {
  const key = lentTo(given);
  if (key) Documents.put({ kind: KIND, key, value: { isOver: true } });
};

const normalOf = (key: string): EffortLevel | "auto" =>
  Seats.isRaised(key) ? levelOf(Seats.raised(Seats.teamOf(key)).effort) : "auto";

// One asleep takes it back when it is next awake, and the row goes first so no two sweeps send it.
const sweep = async (): Promise<void> => {
  for (const { key: lent, value } of Documents.all(KIND, Lent)) {
    const key = Moves.latest(lent);
    if (!value.isOver || Presences.ofKey(key) !== "online") continue;
    Documents.drop(KIND, lent);
    await send(key, normalOf(key)).catch((error: unknown) => {
      Documents.put({ kind: KIND, key: lent, value });
      console.error(`[effort] ${key} kept what its lead set`, error);
    });
  }
};

export const Efforts = { end, isLendable, lend, raise, sweep };
