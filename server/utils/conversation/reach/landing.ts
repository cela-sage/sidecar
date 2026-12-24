import { EventEmitter } from "node:events";

export interface Landing {
  key: string;
  text: string;
  /** Claude Code turned it away, so its agent never reads it. */
  isDropped: boolean;
}

export type LandingWait = Omit<Landing, "isDropped"> & { within: number };

const landed = new EventEmitter<{ landed: [Landing] }>().setMaxListeners(0);

/** What the mod says became of a message, or nothing when it says nothing in time. */
const after = ({ key, text, within }: LandingWait): Promise<Landing | undefined> =>
  new Promise((resolve) => {
    const finish = (landing?: Landing): void => {
      clearTimeout(timer);
      landed.off("landed", hear);
      resolve(landing);
    };
    const hear = (landing: Landing): void => {
      if (landing.key === key && landing.text === text) finish(landing);
    };
    const timer = setTimeout(finish, within);
    landed.on("landed", hear);
  });

export const Landings = { after, tell: (landing: Landing): void => void landed.emit("landed", landing) };
