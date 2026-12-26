import type { ClaudeState } from "../../../shared/types/claude.ts";
import { ClaudeVersion } from "../../../shared/utils/claude.ts";
import * as Events from "../../db/events.ts";

let state: ClaudeState = { isAutomatic: false, isNew: false, isUpdating: false };

const change = (next: Partial<ClaudeState>): ClaudeState => {
  const before = ClaudeVersion.asked(state);
  state = { ...state, ...next };
  Events.publish({ topic: "claude.changed", key: "", data: state });
  if (ClaudeVersion.asked(state) !== before) Events.publish({ topic: "notices.changed", key: "", data: {} });
  return state;
};

export const ClaudeStates = { change, read: (): ClaudeState => state };
