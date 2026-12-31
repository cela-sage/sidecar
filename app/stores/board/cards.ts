import type { EscalationCard } from "~/utils/notice/card/kind";
import { TicketBoard } from "~/utils/ticket/board";
import { Steps, type TicketStep } from "~/utils/ticket/steps";
import type { TaskMeta } from "~/utils/workstream/look";
import { Seated } from "~~/shared/utils/seated";

export const $cards = defineStore(() => {
  const sidecar = $sidecar();
  const changes = $changes();
  const { needs } = $notice();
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

  const askOf = ({ slug }: TaskMeta): EscalationCard | undefined =>
    needs.here.cards.find((one): one is EscalationCard => one.kind === "escalation" && one.slug === slug);

  const workOf = (key: string): TaskMeta | undefined => {
    const agent = sidecar.sessionOf(key);
    return agent && TicketCards.of({ agent, cards: written.value, files: tickets.value });
  };

  events.on("ticket.tasks", () => void refresh());
  events.onReady(() => void refresh());

  return { askOf, stepsOf, workOf };
});
