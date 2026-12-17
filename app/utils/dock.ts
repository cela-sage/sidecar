import type { DockTab } from "../../shared/types/dock.ts";
import type { LiveSession } from "../../shared/types/conversation/status.ts";

export type DockDoor = { kind: "show"; tab: DockTab } | { kind: "attach"; key: string } | { kind: "stay" };

export type DockOffer = "wake" | "attach";

type Front = Pick<LiveSession, "key" | "presence" | "archived">;

export interface DockFront {
  session?: Front;
  tabs: DockTab[];
}

export interface DockLeaving extends DockFront {
  isOpen: boolean;
  thisWindow: string;
}

// `claude attach` opens a job and starts a stopped one, so an offline conversation and one with no job never attach on their own.
const doorOf = ({ session, tabs }: DockFront): DockDoor => {
  const held = session && tabs.find((tab) => tab.key === session.key);
  if (held) return { kind: "show", tab: held };
  return session?.presence === "online" && !session.archived ? { kind: "attach", key: session.key } : { kind: "stay" };
};

const leaving = ({ session, tabs, isOpen, thisWindow }: DockLeaving): DockTab[] =>
  tabs.filter((tab) => tab.window === thisWindow && !(isOpen && tab.key === session?.key));

const offerOf = ({ session, tabs }: DockFront): DockOffer | undefined => {
  if (!session || session.archived || tabs.some((tab) => tab.key === session.key)) return undefined;
  return session.presence === "offline" ? "wake" : "attach";
};

export const DockFollow = { doorOf, leaving, offerOf };
