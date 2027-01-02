import { Pace } from "../../../../lib/pace.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { ChannelNote } from "../../../../shared/utils/channel/note.ts";
import { deliver } from "../reach/inbox.ts";
import { TurnBus } from "../turn/bus.ts";
import type { ConversationTurn } from "../turn/chat.ts";
import { LiveTurns } from "../turn/live.ts";

const CAP_MS = 120_000;
const STARTS_MS = 30_000;
const POLL_MS = 250;

const KEEP =
  "First keep with your `remember` tool what another job needs from this one: what you learned about this code that isn't written in it, and what the user told you about how they want things.";

export interface LastTurnAsk {
  key: string;
  text: string;
  by: string;
  slug?: string;
}

export interface LastTurnTaken {
  key: string;
  from: string;
}

const waitFor = async (done: () => boolean, within: number): Promise<boolean> =>
  (await Pace.until(done, { every: POLL_MS, within })) || done();

const ask = async ({ key, text, by, slug }: LastTurnAsk): Promise<LastTurnTaken | undefined> => {
  const from = LiveTurns.cursor();
  const sent = await deliver({
    key,
    text,
    ...filled({ slug }),
    ...(by === "YOU" ? {} : { from: by }),
    fromPlugin: ChannelNote.ORIGIN,
    canWake: false,
  });
  return sent.delivered ? { key, from } : undefined;
};

const over = async ({ key, from }: LastTurnTaken): Promise<string | undefined> => {
  const heard = (): ConversationTurn[] => LiveTurns.after(key, from) ?? LiveTurns.recent(key);
  if (!(await waitFor(() => heard().some((turn) => turn.role === "assistant"), STARTS_MS))) return "It did not answer";
  if (!(await waitFor(() => heard().some((turn) => turn.kind === "end"), CAP_MS)))
    return "It is still answering after 2 minutes";
  await waitFor(() => !TurnBus.snapshot()[key]?.doing, STARTS_MS);
  return undefined;
};

export const LastTurn = { KEEP, ask, over, waitFor };
