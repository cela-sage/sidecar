import type { RaisedAsk } from "../channel/raise.ts";
import { ChannelRaise } from "../channel/raise.ts";
import type { StackCard } from "./cards.ts";

/** An ask as its asker texts it. */
export interface AskView extends RaisedAsk {
  code?: string;
  /** Where it stands among the questions asked with it. */
  step?: string;
}

type CardOf<K extends StackCard["kind"]> = Extract<StackCard, { kind: K }>;

const VIEWS: { [K in StackCard["kind"]]: (card: CardOf<K>) => AskView } = {
  blocked: ({ line, text }) => ({ code: text, headline: "Auto mode stopped this. Should it run?", why: line }),
  dismiss: ({ rows, text }) => {
    const [only] = rows.length === 1 ? rows : [];
    return { headline: `Can I let ${only?.name ?? `these ${rows.length}`} go?`, why: text };
  },
  escalation: ({ text }) => ChannelRaise.askOf(text),
  login: ({ text }) => ({ headline: "Claude Code signed you out", why: text }),
  mention: ({ text }) => ChannelRaise.askOf(text),
  permission: ({ question, text, tool }) => ({
    code: text,
    headline: tool.name === "Bash" ? "Can I run this?" : `Can I use ${tool.name} on this?`,
    ...(question.line ? { why: question.line } : {}),
  }),
  question: ({ tag, text }) => ({ headline: text, ...(tag ? { step: tag } : {}) }),
  signOff: ({ text }) => ({ headline: text, why: "It's done. Good to go?" }),
  stopped: ({ lines, text }) => ({
    headline: lines.length > 1 ? `${lines.length} chats stopped halfway` : "I stopped halfway",
    why: text,
  }),
  waits: () => ({ headline: "My plan is ready", why: "Have a look and answer it in our chat." }),
};

const viewOf = <K extends StackCard["kind"]>(card: CardOf<K> & { kind: K }): AskView => VIEWS[card.kind](card);

// What stops an agent comes first, then what was asked longest ago, and a finished ticket stops no one.
const RANK: Record<StackCard["kind"], number> = {
  blocked: 0,
  login: 0,
  permission: 0,
  question: 0,
  stopped: 0,
  waits: 0,
  dismiss: 1,
  escalation: 1,
  mention: 1,
  signOff: 2,
};

const inOrder = (a: StackCard, b: StackCard): number =>
  RANK[a.kind] - RANK[b.kind] || Date.parse(a.at) - Date.parse(b.at) || a.name.localeCompare(b.name);

export const AskCards = { inOrder, viewOf };
