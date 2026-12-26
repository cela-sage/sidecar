import type { Who } from "@cela/design/film";

const TREE = '[data-region="org-tree"]';
const FOLD_MS = 140;
const NUDGE_MS = 520;

const faceIn = (row: ParentNode): HTMLElement | undefined => row.querySelector<HTMLElement>("ink-avatar") ?? undefined;

// Vue takes a row away at once, so a picture of it stands in its place and folds.
const fold = (row: HTMLElement): HTMLElement | undefined => {
  const picture = row.cloneNode(true);
  if (!(picture instanceof HTMLElement)) return undefined;
  const height = `${row.offsetHeight}px`;
  picture.inert = true;
  for (const name of ["data-conversation", "data-id", "role"]) picture.removeAttribute(name);
  row.before(picture);
  const ms = Motion.duration("arrive");
  picture.style.overflow = "clip";
  Opening.move(picture, { ease: "out", frames: [{ offset: 1, opacity: 0 }], ms: FOLD_MS });
  const folding = Opening.move(picture, {
    at: FOLD_MS,
    frames: [{ height }, { height: "0px" }],
    ms,
  });
  folding.onfinish = () => picture.remove();
  return picture;
};

export interface LeavingRow {
  key: string;
  row: HTMLElement;
  who: Who;
}

export interface OrgLeaving {
  /** Someone in the sidebar runs up to whoever they answered to, and their row folds behind them. */
  agent: (leaver: LeavingRow) => void;
  /** The row of a team or a domain folds. */
  place: (row: HTMLElement, slug: string) => void;
}

export const useOrgLeaving = (): OrgLeaving => {
  const leaving = $leaving();
  const sidecar = $sidecar();

  const isQuiet = (): boolean => Motion.isReduced() || !!leaving.project;

  const agent = ({ key, row, who }: LeavingRow): void => {
    const gone = leaving.agents.get(key);
    if (!gone || sidecar.sessionOf(key) || isQuiet()) return;
    const from = faceIn(row);
    const above = gone.above && document.querySelector(`${TREE} [data-conversation="${CSS.escape(gone.above)}"]`);
    const to = above ? faceIn(above) : undefined;
    const box = from && Opening.boxOf(from);
    const picture = fold(row);
    if (!box || !to || !picture) return;
    faceIn(picture)?.style.setProperty("visibility", "hidden");
    leaving.rise(key, {
      from: Opening.middleOf(box),
      size: box.w,
      to: Opening.middleOf(Opening.boxOf(to)),
      who,
    });
    to.animate([{ scale: "1" }, { scale: "1.12 .88" }, { scale: ".96 1.05" }, { scale: "1" }], {
      delay: RISE * 1000,
      duration: NUDGE_MS,
      easing: Motion.ease("out"),
    });
  };

  const place = (row: HTMLElement, slug: string): void => {
    if (leaving.places.has(slug) && !isQuiet()) fold(row);
  };

  return { agent, place };
};
