import type { Box, ChartPlaces } from "~/utils/project";
import type { ProjectChart } from "./places";

type Hook = (node: Element, done: () => void) => void;

export interface ChartFly {
  /** The card or the row comes from where it was let in, and goes back to the line it hung from. */
  enter: Hook;
  /** The rule grows out of the card or the row it belongs to. */
  grow: Hook;
  leave: Hook;
}

const place = (el: HTMLElement, box: Box): void => {
  for (const [name, value] of Object.entries(Chart.styleOf(box))) el.style.setProperty(name, value);
};

const settledAfter = (done: () => void): void => {
  setTimeout(done, Motion.isReduced() ? 0 : Motion.duration("travel"));
};

const isMoved = (node: Element): node is HTMLElement => node instanceof HTMLElement && !Motion.isReduced();

const shutIn = ({ domains, teams }: ChartPlaces, id: string): Box | undefined => {
  const card = domains[id];
  if (card) return { ...card, w: 0, x: card.x + card.w / 2 };
  const row = teams[id];
  return row && { ...row, h: 0 };
};

// An editor inside it has already drawn it where it ends, so it is put at its start with no transition.
const fly = (node: HTMLElement, { from, to }: { from: Box; to: Box }): void => {
  node.style.transition = "none";
  place(node, from);
  void node.offsetWidth;
  node.style.transition = "";
  place(node, to);
};

export const useChartFly = ({ cues, picked, rest }: Pick<ProjectChart, "cues" | "picked" | "rest">): ChartFly => {
  const chart = $projectChart();
  let before = rest.value;
  watch(rest, (_, was) => (before = was), { flush: "sync" });

  const enter: Hook = (node, done) => {
    settledAfter(done);
    if (!isMoved(node)) return;
    const { id = "" } = node.dataset;
    const to = rest.value.domains[id] ?? rest.value.teams[id];
    if (!to || id in cues.value) return;
    const opened = chart.naming?.id === id ? before.plus : undefined;
    node.dataset.gone = String(!opened);
    fly(node, { from: opened ?? shutIn(rest.value, id) ?? to, to });
    node.dataset.gone = "false";
  };

  const leave: Hook = (node, done) => {
    settledAfter(done);
    if (!isMoved(node)) return;
    const shut = shutIn(before, node.dataset.id ?? "");
    if (shut) place(node, shut);
    node.dataset.gone = "true";
  };

  const grow: Hook = (node, done) => {
    settledAfter(done);
    if (isMoved(node) && picked.value) fly(node, picked.value);
  };

  return { enter, grow, leave };
};
