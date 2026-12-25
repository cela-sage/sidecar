import { AskWords } from "../../../shared/utils/ask-words.ts";
import { CLAUDE_INSTALL } from "../../../shared/utils/claude.ts";
import type { RaisedAsk } from "../../../shared/utils/raised-ask.ts";
import type { StackCard } from "./card/kind";

/** An ask as its asker texts it. */
export interface AskView extends RaisedAsk {
  code?: string;
  /** Where it stands among the questions asked with it. */
  step?: string;
}

type CardOf<K extends StackCard["kind"]> = Extract<StackCard, { kind: K }>;

const VIEWS: { [K in StackCard["kind"]]: (card: CardOf<K>) => AskView } = {
  blocked: ({ line, text }) => ({ code: text, headline: AskWords.blocked, why: line }),
  dismiss: ({ rows, text }) => ({ headline: AskWords.dismiss(rows.map(({ name }) => name)), why: text }),
  escalation: ({ text }) => AskWords.raised(text),
  login: ({ text }) => ({ headline: AskWords.login, why: text }),
  mention: ({ raise }) => AskWords.raised(raise.text),
  permission: ({ question, text, tool }) => ({
    code: text,
    headline: AskWords.permission(tool.name),
    ...filled({ why: question.line }),
  }),
  question: ({ tag, text }) => ({ headline: text, ...filled({ step: tag }) }),
  setup: () => ({ ...AskWords.setup, code: CLAUDE_INSTALL }),
  signOff: ({ text }) => ({ headline: text, why: AskWords.signOff }),
  stopped: ({ lines, text }) => ({ headline: AskWords.stopped(lines.length), why: text }),
  waits: () => AskWords.plan,
};

/** A press would answer what its row can't show, so it is opened and read first. The line that installs Claude Code fits its row. */
const hidesMore = ({ kind }: StackCard, { code, written }: AskView): boolean =>
  kind === "dismiss" || (!!code && kind !== "setup") || !!written;

const viewOf = <K extends StackCard["kind"]>(card: CardOf<K> & { kind: K }): AskView => VIEWS[card.kind](card);

// Nobody works without Claude Code, then comes what stops an agent, then what was asked longest ago, and a finished ticket stops no one.
const RANK: Record<StackCard["kind"], number> = {
  setup: 0,
  blocked: 1,
  login: 1,
  permission: 1,
  question: 1,
  stopped: 1,
  waits: 1,
  dismiss: 2,
  escalation: 2,
  mention: 2,
  signOff: 3,
};

const inOrder = (a: StackCard, b: StackCard): number =>
  RANK[a.kind] - RANK[b.kind] || Date.parse(a.at) - Date.parse(b.at) || a.name.localeCompare(b.name);

export const AskCards = { hidesMore, inOrder, viewOf };
