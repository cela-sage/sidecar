import type { RuleCheck, RuleList, RulePlace, SavePlace } from "~~/shared/types/permission";

export interface RuleAnswer {
  before: string;
  rule?: string;
  after?: string;
  isQuiet?: boolean;
}

const LISTS: { id: RuleList; name: string; tip: string }[] = [
  { id: "allow", name: "Allow", tip: "Runs without asking" },
  { id: "ask", name: "Ask", tip: "Always asks first" },
  { id: "deny", name: "Deny", tip: "Never runs" },
];

const PLACES: Record<RulePlace, { name: string; path: string }> = {
  user: { name: "All projects", path: "~/.claude/settings.json" },
  project: { name: "Project", path: ".claude/settings.json" },
  local: { name: "Only you", path: ".claude/settings.local.json" },
  managed: { name: "Managed", path: "Your organization set this one, so it stays" },
};

const SAVE_PLACES: SavePlace[] = ["user", "project", "local"];

const SAYS: Record<RuleList, string> = {
  allow: "It runs without asking, because ",
  ask: "It asks first, because ",
  deny: "It never runs, because ",
};

const nameOfList = (id: RuleList): string => LISTS.find((one) => one.id === id)?.name ?? id;

const answerOf = (check: RuleCheck, mode: string): RuleAnswer => {
  if (!check.answered)
    return {
      before: "No answer from this conversation. One that started before this version has to resume first.",
      isQuiet: true,
    };
  if (!check.rule) return { before: `No rule answers it, so ${mode} decides.` };
  const where = check.place ? `, in ${PLACES[check.place].name}` : "";
  return { before: SAYS[check.decision], rule: check.rule, after: ` is in ${nameOfList(check.decision)}${where}.` };
};

const OFFLINE: RuleAnswer = { before: "Offline, so it can't check this.", isQuiet: true };

const folderOf = (cwd: string): string => cwd.replace(/^\/Users\/[^/]+/, "~");

export const SessionRules = {
  answerOf,
  folderOf,
  lists: LISTS,
  nameOfList,
  offline: OFFLINE,
  places: PLACES,
  savePlaces: SAVE_PLACES,
};
