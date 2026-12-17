import { board } from "./board/index.ts";
import { chat } from "./chat/index.ts";
import { frame } from "./frame/index.ts";
import { readme } from "./readme/shots.ts";
import { Seed, type ShotState } from "./state.ts";

export const Areas: Record<"frame" | "board" | "chat" | "readme", ShotState[]> = {
  frame: frame.flat(),
  board: board.flat(),
  chat: chat.flat(),
  readme,
};
export type Area = keyof typeof Areas;

export const isArea = (name: string): name is Area => Object.hasOwn(Areas, name);

export const storageOf = ({ storage }: ShotState): Record<string, string> => ({
  "sc:project": Seed.project,
  ...storage,
});

export const findState = (name: string): { area: Area; state: ShotState } => {
  const [area = "", id] = name.split("/");
  if (!isArea(area)) throw new Error(`${area} is not an area: ${Object.keys(Areas).join(", ")}`);
  const state = Areas[area].find((one) => one.id === id);
  if (!state) throw new Error(`${area} has no state ${id}`);
  return { area, state };
};
