import type { DismissRow } from "../types/asks.ts";
import { CLAUDE_GONE } from "./claude.ts";
import { RaisedAsks } from "./raised-ask.ts";
import { plural } from "./text.ts";

const withTeams = ({ name, teams = [] }: DismissRow): string =>
  teams.length ? `${name} and its ${plural(teams.length, "team")}` : name;

/** How an ask is said, on its card and in its Mac notification alike. */
export const AskWords = {
  blocked: "Auto mode stopped this. Should it run?",
  dismiss: ([row, ...more]: DismissRow[]): string =>
    `Can I let ${row && !more.length ? withTeams(row) : `these ${more.length + 1}`} go?`,
  login: "Claude Code signed you out",
  permission: (tool: string): string => (tool === "Bash" ? "Can I run this?" : `Can I use ${tool} on this?`),
  plan: { headline: "My plan is ready", why: "Have a look and answer it in our chat." },
  raised: RaisedAsks.of,
  setup: { headline: CLAUDE_GONE, why: "Nobody can start or wake up until it's back" },
  signOff: "It's done. Good to go?",
  stopped: (count: number): string => (count > 1 ? `${count} chats stopped halfway` : "I stopped halfway"),
};
