import z from "zod";

const Shape = z.object({ at: z.string(), was: z.string().optional() });
type Shape = z.infer<typeof Shape>;

export interface HandLine {
  text: string;
  hand?: Shape;
}

const REASON = "the user took it out by hand";

/** The line in the user's words, which is the agent's own again once they put those back. */
const write = <T extends HandLine>(line: T, text: string): T => {
  if (line.text === text) return line;
  const was = line.hand ? line.hand.was : line.text;
  return { ...line, text, hand: was === text ? undefined : { at: new Date().toISOString(), was } };
};

export const Hand = { REASON, Shape, write };
