import type { Film } from "@cela/design/film";
import type { ShallowRef } from "vue";
import type { LeadStart } from "~/stores/project/creation";
import type { Move } from "~/utils/project";

export interface ProjectOpening {
  /** The film is over, so the window is all there is. */
  arrive: () => void;
  film: Readonly<ShallowRef<((root: HTMLElement) => Film) | undefined>>;
  open: (stage: HTMLElement) => Promise<void>;
}

/** A face on the stage, and the avatar in the window that it lands on. */
interface Flyer {
  from: HTMLElement;
  seat: HTMLElement;
}

interface Landed {
  leads: (Flyer & { lead: LeadStart })[];
  /** Chief of Staff goes to its button, which brings it back over any project. */
  chief?: Flyer;
  /** The Project Lead goes to the top of the sidebar. */
  own?: Flyer;
}

const FLIGHT = 600;
const CHIEF = { height: 24, start: 140 };
const OWN = { height: 70, start: 320 };
const LEAD = { first: 460, gap: 70, height: 110 };
const TEXTS = { apart: 620, first: 760 };
const WAIT_FRAMES = 360;

const one = (root: ParentNode, selector: string): HTMLElement | undefined =>
  root.querySelector<HTMLElement>(selector) ?? undefined;
const every = (root: ParentNode, selector: string): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(selector)];
const frame = (): Promise<number> => new Promise((done) => requestAnimationFrame(done));

const CHAT = '[data-region="conversation-main"]';
const TEXTED = '[data-region="lead-welcome"] [data-spot]';
const BAR = '[data-region="side-top"]';
const HOME = '[data-region="chief-call"] ink-avatar';
const TREE = '[data-region="org-tree"]';
const LEAD_SEAT = `${TREE} [data-region="lead-place"] ink-avatar`;

/** The stage becomes the window: the sidebar slides in, everyone flies to the seat they keep there, and the prompt stays where it is. */
export const useProjectOpening = (): ProjectOpening => {
  const { creation, editor, flow, lead: projectLead, outfits, rules, voices } = $project();
  const { draft } = $composer();
  const { face: chiefFace } = $chief();
  const film = shallowRef<(root: HTMLElement) => Film>();
  let runs: Animation[] = [];
  let seats: HTMLElement[] = [];

  // The film's clock can stop a frame short of the last one landing.
  const arrive = (): void => {
    for (const seat of seats) seat.style.visibility = "";
    seats = [];
    for (const run of runs) run.cancel();
    runs = [];
    film.value = undefined;
    flow.forget();
    editor.clear();
    rules.clear();
    outfits.clear();
    voices.clear();
    creation.clear();
    flow.phase = "idle";
    draft.focus();
  };

  const landedOn = (stage: HTMLElement): Landed => {
    const flyerOf = (name: string, seat: string): Flyer | undefined => {
      const [from, to] = [one(stage, `[data-film="${CSS.escape(name)}"] ink-avatar`), one(document, seat)];
      return from && to && { from, seat: to };
    };
    return {
      leads: (creation.made?.leads ?? []).flatMap((lead) => {
        const row = `${TREE} [data-conversation="${CSS.escape(lead.key ?? "")}"] ink-avatar`;
        const flyer = lead.key ? flyerOf(lead.lead, row) : undefined;
        return flyer ? [{ ...flyer, lead }] : [];
      }),
      ...filled({ chief: flyerOf(chiefFace.name, HOME), own: flyerOf(projectLead.face.name, LEAD_SEAT) }),
    };
  };

  // The sidebar draws what was just made a few frames later, and a lead that never shows is not waited for.
  const landed = async (stage: HTMLElement): Promise<Landed> => {
    const started = creation.made?.leads.filter(({ state }) => state === "started").length ?? 0;
    let found = landedOn(stage);
    const isAll = ({ chief, leads, own }: Landed): boolean =>
      !!chief && (!!own || creation.place === "away") && leads.length >= started;
    for (let count = 0; count < WAIT_FRAMES && !isAll(found); count += 1) {
      await frame();
      found = landedOn(stage);
    }
    return found;
  };

  const makeRoom = (stage: HTMLElement): void => {
    const shell = stage.closest(".shell");
    const [side, column] = [shell && one(shell, ".side"), shell && one(shell, ".column")];
    if (!side || !column) return;
    const [all, left, right] = [stage, side, column].map(Opening.boxOf);
    if (!all || !left || !right) return;
    runs.push(
      Opening.move(side, { frames: [{ offset: 0, translate: `${-left.x - left.w}px 0` }] }),
      Opening.move(column, {
        frames: [
          {
            height: `${all.h}px`,
            left: `${all.x - right.x}px`,
            offset: 0,
            top: `${all.y - right.y}px`,
            width: `${all.w}px`,
          },
          { height: `${right.h}px`, left: "0px", offset: 1, top: "0px", width: `${right.w}px` },
        ],
      }),
    );
  };

  // The Project Lead texts once it sits, one text at a time.
  const fillWindow = ({ leads }: Landed): void => {
    const landAt = (at: number): number => LEAD.first + at * LEAD.gap + FLIGHT;
    for (const [at, el] of every(document, `${BAR} > *, [data-region="side-find"]`).entries())
      runs.push(Opening.come(el, 200 + at * 45));
    const homes = new Map(leads.map(({ seat }, at) => [seat.closest("[role='treeitem']"), landAt(at)]));
    const rows = every(document, `${TREE} [role="treeitem"]`);
    let late = landAt(0) - 240;
    for (const [at, row] of rows.entries()) {
      const next = rows[at + 1];
      const own = homes.get(row) ?? (next && homes.get(next));
      late = own ? own - (homes.has(row) ? 150 : 240) : late + 45;
      runs.push(Opening.come(row, late));
    }
    for (const el of every(document, `${CHAT} header > *`)) runs.push(Opening.come(el, TEXTS.first - 400));
    for (const [at, el] of every(document, TEXTED).entries())
      runs.push(Opening.come(el, TEXTS.first + at * TEXTS.apart));
  };

  const movesOf = ({ chief, leads, own }: Landed): Move[] => {
    const flights = leads.map(({ from, lead, seat }, at) => ({
      from,
      height: LEAD.height,
      seat,
      start: (LEAD.first + at * LEAD.gap) / 1000,
      who: { ...lead.look, name: lead.lead, rank: "lead" as const },
    }));
    const heads = [
      ...(chief ? [{ ...chief, height: CHIEF.height, start: CHIEF.start / 1000, who: chiefFace }] : []),
      ...(own ? [{ ...own, height: OWN.height, start: OWN.start / 1000, who: projectLead.face }] : []),
    ];
    return [...flights, ...heads].map(({ from, seat, ...rest }) => {
      const [was, is] = [from, seat].map(Opening.boxOf);
      if (!was || !is) throw new Error("A seat was not measured.");
      return { ...rest, from: Opening.middleOf(was), seat, size: [was.w, is.w], to: Opening.middleOf(is) };
    });
  };

  const open = async (stage: HTMLElement): Promise<void> => {
    if (flow.phase !== "idle" || !creation.made) return;
    flow.phase = "landing";
    creation.land();
    const found = await landed(stage);
    if (Motion.isReduced()) return arrive();
    const moves = movesOf(found);
    seats = moves.map(({ seat }) => seat);
    makeRoom(stage);
    fillWindow(found);
    const flying = new Set([found.chief, found.own, ...found.leads].map((face) => face?.from));
    const faces = every(stage, "[data-film] ink-avatar");
    for (const el of [...every(stage, "[data-leaves]"), ...faces.filter((face) => !flying.has(face))])
      runs.push(Opening.leave(el));
    film.value = (root) => ProjectFilms.open(root, { leaving: faces.filter((face) => flying.has(face)), moves });
    flow.phase = "opening";
  };

  return { arrive, film, open };
};
