import type { Who } from "@cela/design/film";

const TREE = '[data-region="org-tree"]';
const FOLD_MS = 140;
const NUDGE_MS = 520;
const APART_S = 0.05;

const hide = (face: HTMLElement): void => face.style.setProperty("visibility", "hidden");

const faceIn = (row: ParentNode): HTMLElement | undefined => row.querySelector<HTMLElement>("ink-avatar") ?? undefined;

// Vue takes a row away at once, so a picture of it stands in its place and folds.
const fold = (row: HTMLElement): HTMLElement | undefined => {
  const picture = row.cloneNode(true);
  if (!(picture instanceof HTMLElement)) return undefined;
  const height = `${row.offsetHeight}px`;
  picture.inert = true;
  for (const name of ["data-conversation", "data-id", "role"]) picture.removeAttribute(name);
  row.after(picture);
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

  const isQuiet = (): boolean => Motion.isReduced() || !!leaving.project;

  // What a team or a domain holds folds with it.
  const isHeld = (row: HTMLElement): boolean => {
    const place = row.parentElement?.closest<HTMLElement>("[data-id]");
    return !!place && (leaving.left.has(place.dataset.id ?? "") || isHeld(place));
  };

  const agent = ({ key, row, who }: LeavingRow): void => {
    const gone = leaving.agents.get(key);
    if (!gone || !leaving.left.has(key) || isQuiet()) return;
    const from = faceIn(row);
    const above = gone.above && document.querySelector(`${TREE} [data-conversation="${CSS.escape(gone.above)}"]`);
    const to = above ? faceIn(above) : undefined;
    const box = from && Opening.boxOf(from);
    const picture = isHeld(row) ? undefined : fold(row);
    if (!box || !to) return;
    const face = picture && faceIn(picture);
    if (face) hide(face);
    const at = leaving.rises.size * APART_S;
    leaving.rise(key, {
      at,
      from: Opening.middleOf(box),
      size: box.w,
      to: Opening.middleOf(Opening.boxOf(to)),
      who,
    });
    if (at) return;
    to.animate([{ scale: "1" }, { scale: "1.12 .88" }, { scale: ".96 1.05" }, { scale: "1" }], {
      delay: RISE * 1000,
      duration: NUDGE_MS,
      easing: Motion.ease("out"),
    });
  };

  const place = (row: HTMLElement, slug: string): void => {
    if (!leaving.left.has(slug) || isQuiet() || isHeld(row)) return;
    const picture = fold(row);
    for (const face of picture?.querySelectorAll<HTMLElement>("[data-conversation] ink-avatar") ?? []) hide(face);
  };

  return { agent, place };
};
