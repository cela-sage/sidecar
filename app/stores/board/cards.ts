import { lowerFirst, omit } from "es-toolkit";
import type { Speaker } from "~/utils/channel/cast";
import type { EscalationCard } from "~/utils/notice/card/kind";
import type { PressHome } from "~/utils/press";
import { TicketBoard } from "~/utils/ticket/board";
import { TicketFace } from "~/utils/ticket/owner";
import { Steps, type TicketStep } from "~/utils/ticket/steps";
import type { TaskMeta } from "~/utils/workstream/look";
import { Seated } from "~~/shared/utils/seated";

export const $cards = defineStore(() => {
  const sidecar = $sidecar();
  const changes = $changes();
  const { needs } = $notice();
  const { lead } = $project();
  const events = useEvents();
  const { data: written, refresh } = useApi(api.ticket.cards, { default: () => ({}) });

  const tickets = computed(() => changes.listed.filter(TicketBoard.isTicket));

  const helperOf = (key?: string): string | undefined => {
    const session = sidecar.sessionOf(key);
    return session && Seated.nameOf(session);
  };

  /** What a ticket is made of: its subtasks, or the tasks its agent wrote where it has none, naming whoever is not `by`. */
  const stepsOf = (meta: TaskMeta, by?: string): TicketStep[] => {
    const children = TicketBoard.childrenOf(changes.listed, meta.slug);
    if (!children.length)
      return (written.value[meta.slug]?.tasks ?? []).map((one) =>
        Steps.ofTask(one, one.who === by ? undefined : helperOf(one.who)),
      );
    return children.map((one) => {
      const { team } = one.task;
      return Steps.ofChild(one, team && `# ${Tasks.nameOf(sidecar.catalogue, team).name}`);
    });
  };

  /** Who hears what is said on a ticket: its team's lead, else its domain's, else the project's. */
  const ownerOf = ({ task }: TaskMeta): Speaker => TicketFace.of({ lead: lead.look, sessions: sidecar.sessions, task });

  const builderOf = ({ slug }: TaskMeta): Speaker | undefined => {
    const card = written.value[slug];
    const builder = card && TicketOwner.builder(card, sidecar.sessions);
    return builder && TicketFace.speakerOf(builder);
  };

  /** Whose face a ticket wears: who builds it, and until somebody does its owner, or whoever leads the `home` it would go to. */
  const frontOf = (meta: TaskMeta, home?: PressHome): Speaker =>
    builderOf(meta) ??
    ownerOf(home ? { ...meta, task: { ...omit(meta.task, ["domain", "team"]), ...PressWorlds.spotOf(home) } } : meta);

  const standingOf = (meta: TaskMeta): string => {
    const standing = TicketBoard.standingOf(meta.task);
    const builder = builderOf(meta);
    return builder && standing ? `${builder.name}, ${lowerFirst(standing)}` : standing;
  };

  const askOf = ({ slug }: TaskMeta): EscalationCard | undefined =>
    needs.here.cards.find((one): one is EscalationCard => one.kind === "escalation" && one.slug === slug);

  const workOf = (key: string): TaskMeta | undefined => {
    const agent = sidecar.sessionOf(key);
    return agent && TicketCards.of({ agent, cards: written.value, files: tickets.value });
  };

  events.on("ticket.tasks", () => void refresh());
  events.onReady(() => void refresh());

  return { askOf, frontOf, ownerOf, standingOf, stepsOf, workOf };
});
