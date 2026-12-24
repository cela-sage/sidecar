import type { DrawnDiagram } from "~~/shared/types/diagram";

const drawn = new Map<string, Promise<DrawnDiagram | undefined>>();

/** A diagram's drawing, asked of the server once for each source, and none for a source that does not draw. */
const of = (source: string): Promise<DrawnDiagram | undefined> => {
  const known = drawn.get(source);
  if (known) return known;
  const asked = $fetch<DrawnDiagram>("/api/diagram", { body: { text: source }, method: "POST" }).catch(() => undefined);
  drawn.set(source, asked);
  return asked;
};

export const Diagrams = { of };
