import type { OrgConversation } from "~/utils/org/types";

export interface DomainBoardPress {
  leadOf: (domain?: string) => OrgConversation | undefined;
  open: (at: { domain: string; team: string }) => void;
}

// A domain's board draws only in its Domain Lead's conversation, so the press lands there with the board open on the team.
export const useDomainBoard = (): DomainBoardPress => {
  const tree = useOrgTree();
  const boards = $boards();
  const nav = $nav();

  const leadOf = (domain?: string): OrgConversation | undefined =>
    domain ? Org.seatsOf(tree.value, domain).find((one) => one.role === "DL") : undefined;

  const open = ({ domain, team }: { domain: string; team: string }): void => {
    const lead = leadOf(domain);
    if (!lead) return;
    boards.asked = domain;
    boards.team = team;
    nav.go({ kind: "conversation", key: lead.key });
  };

  return { leadOf, open };
};
