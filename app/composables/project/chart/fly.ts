import type { Box, ChartPlaces } from "~/utils/project";
import type { ProjectChart } from "./places";

type Hook = (node: Element, done: () => void) => void;

export interface ChartFly {
  /** The card or the row comes from where it was let in, and goes back to the line it hung from. */
  enter: Hook;
  /** The rule folds back into the card or the row it grew out of. */
  fold: Hook;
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

const fly = (node: HTMLElement, { from, to }: { from: Box; to: Box }): void => {
  place(node, from);
  void node.offsetWidth;
  place(node, to);
};

export const useChartFly = ({ cues, picked, rest }: Pick<ProjectChart, "cues" | "picked" | "rest">): ChartFly => {
  const chart = $projectChart();
  let before = rest.value;
  let grewFrom: Box | undefined;
  watch(rest, (_, was) => (before = was), { flush: "sync" });
  watch(picked, (now, was) => (grewFrom = now?.from ?? was?.from), { flush: "sync", immediate: true });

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

  const fold: Hook = (node, done) => {
    settledAfter(done);
    if (isMoved(node) && grewFrom) place(node, grewFrom);
  };

  return { enter, fold, grow, leave };
};
