import { draw, openStage, pour, route, show } from "@cela/design/film";
import type { Film, Ink, Point } from "@cela/design/film";

export interface TeamsFilm {
  columns: {
    /** Where the ink leaves the lead's card, on the line its teams hang from. */
    from: Point;
    rows: {
      at: Point;
      /** The team is leaving, so its ink runs back up to its lead. */
      isLeaving?: boolean;
      start: number;
      time: number;
    }[];
  }[];
}

/** Each lead lets go of a drop per team; they run down the line under the card and turn into the teams' marks. */
export const teams = (root: HTMLElement, { columns }: TeamsFilm): Film => {
  const stage = openStage(root);
  const [column] = columns;
  if (column) {
    const clip = draw(stage.defs, "clipPath", { id: `${stage.uid}-cards` });
    draw(clip, "rect", { height: stage.height, width: stage.width, y: column.from[1] });
    stage.svg.setAttribute("clip-path", `url(#${stage.uid}-cards)`);
  }
  const runs = columns.flatMap(({ from, rows }) =>
    rows.map(({ at, isLeaving = false, start, time }) => {
      const down: Point[] = [[from[0], from[1] - 6], [from[0], at[1]], at];
      const way = route(isLeaving ? down.toReversed() : down, 8);
      return pour(stage.back, { radius: 3.8, route: way, start, time, tip: 4.6 });
    }),
  );
  const length = Math.max(0, ...runs.map(({ land }) => land)) + 0.5;
  const render = (now: number): void => {
    show(stage.svg, now < length ? 1 : 0);
    if (now >= length) return;
    const inks: Ink[] = [];
    for (const { run } of runs) run(now, inks);
    stage.pool(inks);
  };
  return { length, render };
};
