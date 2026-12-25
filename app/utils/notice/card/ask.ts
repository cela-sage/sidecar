import type { AskOf } from "~~/shared/types/asks";
import type { Speaker } from "~/utils/channel/cast";
import type { CardsAround, DismissCard, EscalationCard, LoginCard, MentionCard, SetupCard, WaitsCard } from "./kind";
import { Voices } from "./voice";

const mention = ({ id, what: text, detail: raise }: AskOf<"mention">, around: CardsAround): MentionCard => {
  const { from: key, slug } = raise;
  const isGone = !around.sessions.some((one) => one.key === key);
  const removed = isGone && raise.speaker ? [{ key, ...raise.speaker }] : [];
  const speaker = ChannelCast.speakerIn({ key, removed, sessions: around.sessions });
  return { id, kind: "mention", at: raise.at, ...Voices.inChannel({ slug, speaker }, around), text, raise };
};

const raisedBy = (from: string, { sessions }: CardsAround): Speaker => {
  const session = sessions.find((one) => one.key === from || one.name === from);
  if (session) return ChannelCast.speakerIn({ key: session.key, sessions });
  return { key: from, kind: "agent", name: from || "An agent", work: "", isMember: false, presence: "offline" };
};

const decision = ({ id, detail }: AskOf<"escalation" | "hire">, around: CardsAround): EscalationCard => {
  const { at, from = "", kind, options, question: text, slug, thread } = detail;
  const voice = Voices.inChannel({ slug, speaker: raisedBy(from, around) }, around);
  const tag = kind === "hire" ? "Hire" : "Escalation";
  return { id, kind: "escalation", at, ...voice, tag, text, slug, thread, options };
};

const plan = ({ id, at, detail: { key } }: AskOf<"prompt">, around: CardsAround): WaitsCard => {
  const text = "Its plan waits on your answer, and only its conversation can take this one.";
  return { id, kind: "waits", at, ...Voices.ofSession(key, around), tag: "Plan", text, key };
};

const setup = ({ id, at, what: text }: AskOf<"setup">): SetupCard => ({
  id,
  kind: "setup",
  at,
  name: "Claude Code",
  where: "",
  text,
});

const dismiss = ({ id, at, from = "", detail, options = [] }: AskOf<"dismiss">, around: CardsAround): DismissCard => ({
  id,
  kind: "dismiss",
  at,
  ...Voices.ofSession(from, around),
  tag: "Dismiss",
  text: detail.reason,
  detail,
  rows: detail.rows.map((row) =>
    row.isPlace ? row : { ...row, speaker: ChannelCast.speakerIn({ key: row.key, sessions: around.sessions }) },
  ),
  options: options.map(({ label }) => label),
});

/** One card for every conversation the login stopped. */
const login = (asks: AskOf<"login">[]): LoginCard[] => {
  const [first] = asks;
  if (!first) return [];
  const since = Math.min(...asks.map(({ detail }) => detail.since));
  const count = plural(asks.length, "conversation");
  const again = asks.length > 1 ? "They send their ask" : "It sends its ask";
  return [
    {
      id: `login:${since}`,
      kind: "login",
      ask: first.id,
      at: new Date(since).toISOString(),
      name: "Claude Code",
      where: count,
      text: `Not logged in, so ${count} stopped. ${again} again when the login lands.`,
    },
  ];
};

export const AskedCards = { decision, dismiss, login, mention, plan, setup };
