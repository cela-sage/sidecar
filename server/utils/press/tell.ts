import { Refusal } from "../../../lib/refusal.ts";
import { deliver, type DeliverOptions } from "../conversation/reach/inbox.ts";
import { DELIVERY_WHY } from "../conversation/reach/why.ts";
import type { PressContext } from "./settle.ts";

export interface PressTelling {
  text: string;
  what: string;
  sender?: Pick<DeliverOptions, "fromPlugin">;
}

// With no sender the message lands signed by Sidecar, so the agent never reads it as the user's words.
const tell = async (
  { author, name, spot }: Pick<PressContext<unknown>, "author" | "name" | "spot">,
  { text, what, sender = {} }: PressTelling,
): Promise<void> => {
  const sent = await deliver({ key: author.key ?? spot.conversation, text, ...sender });
  if (!sent.delivered) throw new Refusal(`${what} did not reach ${name}, because ${DELIVERY_WHY[sent.reason]}`, 2);
};

export const PressTell = { tell };
