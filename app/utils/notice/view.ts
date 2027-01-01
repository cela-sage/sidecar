import { AskWords } from "../../../shared/utils/ask-words.ts";
import { CLAUDE_INSTALL } from "../../../shared/utils/claude.ts";
import type { RaisedAsk } from "../../../shared/utils/raised-ask.ts";
import type { StackCard } from "./card/kind";

export interface AskView extends RaisedAsk {
  code?: string;
  step?: string;
}

type CardOf<K extends StackCard["kind"]> = Extract<StackCard, { kind: K }>;

const VIEWS: { [K in StackCard["kind"]]: (card: CardOf<K>) => AskView } = {
  dismiss: ({ rows, text }) => ({ headline: AskWords.dismiss(rows), why: text }),
  escalation: ({ text }) => AskWords.raised(text),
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
  trust: ({ folder, path }) => ({ code: path, headline: AskWords.trust(folder) }),
  waits: () => AskWords.plan,
};

const hidesMore = ({ kind }: StackCard, { code, written }: AskView): boolean =>
  (!!code && !["setup", "trust"].includes(kind)) || !!written;

const viewOf = <K extends StackCard["kind"]>(card: CardOf<K> & { kind: K }): AskView => VIEWS[card.kind](card);

const RANK: Record<StackCard["kind"], number> = {
  setup: 0,
  permission: 1,
  question: 1,
  stopped: 1,
  trust: 1,
  waits: 1,
  dismiss: 2,
  escalation: 2,
  mention: 2,
  signOff: 3,
};

const inOrder = (a: StackCard, b: StackCard): number =>
  RANK[a.kind] - RANK[b.kind] || Date.parse(a.at) - Date.parse(b.at) || a.name.localeCompare(b.name);

export const AskCards = { hidesMore, inOrder, viewOf };
