import z from "zod";
import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import { LimitKind } from "../../../shared/utils/plan.ts";
import { does } from "../../../shared/utils/text.ts";
import { When } from "../../../shared/utils/when.ts";
import type { IssueAnswer, IssueAnswered } from "../issue/answer.ts";
import { Issues, type IssueSpot } from "../issue/raise.ts";
import { WrapHold } from "./hold.ts";
import { TightLimits, type TightLimit } from "./limit.ts";
import { namesOf } from "./names.ts";
import { WrapSeats } from "./seats.ts";

const WRAP = "Wrap up";
const ONLY = "Only wrap up";
const LEAVE = "No, let them work";

const resumeAt = (back: number): string => `${WRAP}, then resume at ${When.coming(back)}`;

const NAMES: Record<LimitKind, string> = { five_hour: "5 hours", seven_day: "week" };

const Asked = z.object({ keys: z.array(z.string()) });

const spotOf = (about: LimitKind): IssueSpot => ({ kind: "limit", about });

const choicesOf = (back?: number): string[] => (back ? [resumeAt(back), ONLY, LEAVE] : [WRAP, LEAVE]);

const wordsOf = ({ back, kind, percent }: TightLimit, sessions: LiveSession[]): ((card: string) => string) => {
  const user = SidecarConfig.user();
  return (card) =>
    [
      `${Math.round(percent)}% of the plan's ${NAMES[kind]} is used, and ${namesOf(sessions)} ${does(sessions.length, "is")} still working.`,
      `Text ${user} once, in two short lines with nothing before or after them: how much is used, who is still working, each written exactly as above with the @ and the key, and whether they should wrap up and sleep. The answers go in \`ask\`, word for word: \`${JSON.stringify({ id: card, choices: choicesOf(back) })}\`.`,
      `Once ${user} answers, Sidecar asks them itself, so write to none of them.`,
    ].join("\n\n");
};

const raise = async (limit: TightLimit): Promise<void> => {
  const sessions = WrapSeats.working();
  if (!sessions.length) return;
  const facts = { keys: sessions.map(({ key }) => key) };
  await Issues.raise({ ...spotOf(limit.kind), facts, words: wordsOf(limit, sessions) });
};

/** Has Chief of Staff offer it once for each time a limit is nearly used up. */
const look = async (): Promise<void> => {
  const tight = TightLimits.all();
  for (const kind of LimitKind)
    if (!tight.some((one) => one.kind === kind))
      await Issues.over({ ...spotOf(kind), line: "Settled, the limit started again" });
  const [limit] = tight;
  if (limit && limit.percent < 100) await raise(limit);
};

/** Has Chief of Staff offer it now, unless the offer that waits for the user is about everyone at work. */
const make = async (): Promise<void> => {
  const limit = TightLimits.fullest();
  const keys = WrapSeats.working().map(({ key }) => key);
  if (!limit || !keys.length) throw new Refusal("Nobody has to wrap up any more");
  const spot = spotOf(limit.kind);
  const asked = Issues.of({ ...spot, schema: Asked })?.facts.keys ?? [];
  if (keys.every((key) => asked.includes(key)) && (await Issues.isWaiting(spot))) return;
  await Issues.over({ ...spot, line: "Asked again below" });
  await raise(limit);
};

const wrapped = async (pick: string): Promise<IssueAnswered> => {
  const user = SidecarConfig.user();
  const sessions = WrapSeats.working();
  if (!sessions.length)
    return { line: pick, told: `${user} pressed "${pick}", but nobody is working any more. Say so in one short line.` };
  const asked = await WrapSeats.ask(sessions, pick.startsWith(`${WRAP}, `));
  return {
    line: pick,
    told: `${user} pressed "${pick}". ${asked} ${WrapHold.start()} Tell ${user} in one short line, and do nothing else about it.`,
  };
};

const answer = async ({ pick }: IssueAnswer): Promise<IssueAnswered | undefined> => {
  if (pick === WRAP || pick === ONLY || pick.startsWith(`${WRAP}, `)) return wrapped(pick);
  const user = SidecarConfig.user();
  const told = `${user} pressed "${LEAVE}", so everyone goes on. React with an emoji, and do nothing else about it.`;
  return pick === LEAVE ? { line: LEAVE, told } : undefined;
};

export const WrapOffer = { answer, look, make };
