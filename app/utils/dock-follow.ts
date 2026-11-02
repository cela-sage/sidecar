import type { DockTab } from "../../shared/types/dock.ts";
import type { LiveSession } from "../../shared/types/session.ts";

export type DockDoor =
  | { kind: "show"; tab: DockTab }
  | { kind: "attach"; key: string }
  | { kind: "shell" }
  | { kind: "stay" };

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
  const staying = tabs.filter((tab) => !tab.window || tab.key === session?.key);
  const held = session && staying.find((tab) => tab.key === session.key);
  if (held) return { kind: "show", tab: held };
  if (session?.presence === "online" && !session.archived) return { kind: "attach", key: session.key };
  return staying.length ? { kind: "stay" } : { kind: "shell" };
};

const leaving = ({ session, tabs, isOpen, thisWindow }: DockLeaving): DockTab[] =>
  tabs.filter((tab) => tab.window === thisWindow && !(isOpen && tab.key === session?.key));

const canWake = ({ session, tabs }: DockFront): boolean =>
  session?.presence === "offline" && !session.archived && !tabs.some((tab) => tab.key === session.key);

export const DockFollow = { canWake, doorOf, leaving };
