import { Refusal } from "../../../lib/refusal.ts";
import type { DeliveryRefusal } from "../../../shared/types/conversation/status.ts";
import { deliver, type DeliverOptions } from "../conversation/reach/inbox.ts";
import type { PressContext } from "./settle.ts";

export interface PressTelling {
  text: string;
  what: string;
  sender?: Pick<DeliverOptions, "fromPlugin">;
}

const WHY: Record<DeliveryRefusal, string> = {
  "no-live-session": "its conversation isn't running and didn't wake",
  "refused-by-inbox": "its conversation refused the message, so try again in a moment",
  "mod-not-ready": "its conversation hasn't finished starting, so try again in a moment",
  "dropped-as-repeat": "Claude Code dropped it as a repeat of the last message",
};

// With no sender the message lands signed by Sidecar, so the agent never reads it as the user's words.
const tell = async (
  { author, name, spot }: Pick<PressContext<unknown>, "author" | "name" | "spot">,
  { text, what, sender = {} }: PressTelling,
): Promise<void> => {
  const sent = await deliver({ key: author.key ?? spot.conversation, text, ...sender });
  if (!sent.delivered) throw new Refusal(`${what} did not reach ${name}, because ${WHY[sent.reason]}`, 2);
};

export const PressTell = { tell };
