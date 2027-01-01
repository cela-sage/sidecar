import type { SeatLoad } from "../../../shared/types/usage.ts";
import type { Role } from "../../../shared/types/workstream/state.ts";

// A lead has its own tool for each of these, or an agent of its own who does that work.
const UNUSED = ["AskUserQuestion", "EnterWorktree", "ListAgents", "ReportFindings", "ScheduleWakeup", "Workflow"];
const FILE_CHARS = 10_000;
const SKILL_CHARS = 80;

const HANDS_OUT: SeatLoad = { hides: UNUSED, skillChars: SKILL_CHARS, fileChars: FILE_CHARS };

const BY_ROLE: Partial<Record<Role, SeatLoad>> = { EA: HANDS_OUT, PL: HANDS_OUT, DL: { hides: UNUSED } };

const of = (role?: Role): SeatLoad => (role && BY_ROLE[role]) ?? {};

export const SeatLoads = { of };
