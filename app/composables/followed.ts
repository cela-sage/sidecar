import { Pulls } from "~~/shared/utils/pull";
import { TicketBoard } from "~/utils/ticket/board";

/** How whatever a name stands for is going, in a few words: a button of the same message, a PR, a ticket or an agent. */
export const useFollowed = (): ((of: string) => string) => {
  const parts = useMessageParts();
  const pulls = $pull();
  const sidecar = $sidecar();
  const { cards } = $board();
  const tree = useOrgTree();
  const asked = new Set<string>();

  const pullOf = (of: string): string | undefined => {
    const ref = Pulls.refOf(of);
    if (!ref) return undefined;
    const name = Pulls.nameOf(ref);
    if (!asked.has(name)) queueMicrotask(() => pulls.load(name));
    asked.add(name);
    const seen = pulls.of(name);
    return seen && PullLook.lineOf(seen);
  };

  return (of) => {
    const said = parts?.says.value[of] || pullOf(of);
    if (said) return said;
    const ticket = TicketBoard.named(sidecar.catalogue, of);
    if (ticket) return cards.standingOf(ticket);
    const agent = Org.cardNamed(tree.value, of);
    return agent?.step ?? agent?.work ?? "";
  };
};
