import type { DeliveryRefusal } from "../../../../shared/types/conversation/status.ts";
import { CLAUDE_GONE } from "../../../../shared/utils/claude.ts";

/** Why a message never got there, as the end of a sentence that opens with what did not. */
export const DELIVERY_WHY: Record<DeliveryRefusal, string> = {
  "no-live-session": "its conversation isn't running and didn't wake",
  "no-claude-code": `${CLAUDE_GONE} and nothing can wake its conversation`,
  "refused-by-inbox": "its conversation refused the message, so try again in a moment",
  "mod-not-ready": "its conversation hasn't finished starting, so try again in a moment",
  "dropped-as-repeat": "Claude Code dropped it as a repeat of the last message",
};
