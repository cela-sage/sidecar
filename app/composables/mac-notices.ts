import type { LiveSession } from "~~/shared/types/conversation/status";
import type { SidecarEvent } from "~~/shared/types/events";
import type { StackCard } from "~/utils/notice/cards";

interface MacNotice {
  id: string;
  title: string;
  body: string;
  open: () => void;
}

/** Tells the Mac what is done or needs the user, while another app is in front. */
export const useMacNotices = (): void => {
  const busy = $busy();
  const changes = $changes();
  const chief = $chief();
  const front = $frontProject();
  const nav = $nav();
  const needs = $needs();
  const notices = $notices();
  const prompt = $prompt();
  const settings = $settings();
  const stopped = $stopped();
  const since = Date.now();
  const asked = new Map<string, number>();

  const show = ({ id, title, body, open }: MacNotice): void => {
    if (!settings.hasMacNotices || document.hasFocus()) return;
    const notice = new Notification(title, { body, tag: id });
    notice.onclick = () => {
      window.focus();
      notice.close();
      open();
    };
  };

  const openCard = (card: StackCard): void => {
    if (card.kind === "mention" || card.kind === "signOff" || "key" in card) return needs.open(card);
    if (card.project) front.pick(card.project);
    chief.open();
  };

  const showCard = (card: StackCard): void => {
    const { code, headline, why } = AskCards.viewOf(card);
    const body = [headline, code, why].filter(Boolean).join("\n");
    show({ id: card.id, title: card.name, body, open: () => openCard(card) });
  };

  // A ticket carries no time of when it came up for sign-off, so it is new only where the window already held it.
  const isNew = (card: StackCard, held: string[]): boolean =>
    card.kind === "signOff" ? held.includes(card.slug) : Date.parse(card.at) > since;

  // What an agent asks or reports as it stops is told by its own card, so only a plain end of what the user asked is told here.
  const ended = async ({ data: { key, endedAt } }: SidecarEvent<"conversation.unseen">): Promise<void> => {
    const askedAt = asked.get(key);
    if (!endedAt || !askedAt) return;
    await Promise.all([notices.load(), stopped.load()]);
    const sessions = await $fetch<LiveSession[]>("/api/sessions").catch(() => []);
    const session = sessions.find((one) => one.key === key);
    const isTold = needs.all.some(({ at, speaker }) => speaker?.key === key && Date.parse(at) > askedAt);
    if (!session || busy.keys[key]?.doing || isTold) return;
    asked.delete(key);
    const { latest } = session;
    if (latest?.by !== "agent" || latest.at < askedAt) return;
    const title = session.seat?.role === "EA" ? ROLE_NAME.EA : PressWorlds.nameOf(session);
    show({ id: `done:${key}`, title, body: latest.text, open: () => nav.go({ kind: "conversation", key }) });
  };

  watch(
    () => prompt.sent,
    (sent) => {
      for (const { at, key } of sent) asked.set(key, at);
    },
  );
  watch(
    () => ({ cards: needs.all, slugs: changes.listed.map(({ slug }) => slug) }),
    ({ cards }, before) => {
      const known = new Set(before.cards.map(({ id }) => id));
      for (const card of cards) if (!known.has(card.id) && isNew(card, before.slugs)) showCard(card);
    },
  );
  useEvents().on("conversation.unseen", ended);
};
