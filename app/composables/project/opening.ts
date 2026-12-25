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

interface Landed {
  /** The avatar of each lead in the sidebar, by the lead's own face on the stage. */
  leads: { from: HTMLElement; lead: LeadStart; seat: HTMLElement }[];
  chief?: { from: HTMLElement; seat: HTMLElement };
}

const FLIGHT = 600;
const LEAD = { first: 380, gap: 70, height: 110 };
const CHIEF = { height: 70, start: 300 };
const TEXTS = { apart: 620, first: 760 };
const WAIT_FRAMES = 360;

const one = (root: ParentNode, selector: string): HTMLElement | undefined =>
  root.querySelector<HTMLElement>(selector) ?? undefined;
const every = (root: ParentNode, selector: string): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(selector)];
const frame = (): Promise<number> => new Promise((done) => requestAnimationFrame(done));

const CHAT = '[data-region="conversation-main"]';
const TALK = '[data-region="chief-welcome"]';
const LIVE = '[data-live="true"]';
const BAR = '[data-region="side-top"]';
const TREE = '[data-region="org-tree"]';

/** The stage becomes the window: the sidebar slides in, everyone flies to the seat they keep there, and the prompt stays where it is. */
export const useProjectOpening = (): ProjectOpening => {
  const creation = $projectCreation();
  const prompt = $prompt();
  const flow = $projectFlow();
  const np = $newProject();
  const rules = $projectRule();
  const voices = $projectVoices();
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
    np.clear();
    rules.clear();
    voices.clear();
    creation.clear();
    flow.phase = "idle";
    prompt.focus();
  };

  const landedOn = (stage: HTMLElement): Landed => {
    const seated = (creation.made?.leads ?? []).flatMap((lead) => {
      const from = one(stage, `[data-film="${CSS.escape(lead.lead)}"] ink-avatar`);
      const seat = lead.key
        ? one(document, `${TREE} [data-conversation="${CSS.escape(lead.key)}"] ink-avatar`)
        : undefined;
      return from && seat ? [{ from, lead, seat }] : [];
    });
    const from = one(stage, '[data-film="Chief of Staff"] ink-avatar');
    const seat = one(document, `${TREE} [data-region="chief-place"] ink-avatar`);
    return { leads: seated, ...(from && seat ? { chief: { from, seat } } : {}) };
  };

  // The sidebar draws what was just made a few frames later, and a lead that never shows is not waited for.
  const landed = async (stage: HTMLElement): Promise<Landed> => {
    const started = creation.made?.leads.filter(({ state }) => state === "started").length ?? 0;
    let found = landedOn(stage);
    for (let count = 0; count < WAIT_FRAMES && (!found.chief || found.leads.length < started); count += 1) {
      await frame();
      found = landedOn(stage);
    }
    return found;
  };

  const makeRoom = (stage: HTMLElement): void => {
    const shell = stage.closest(".shell");
    const [side, column] = [shell && one(shell, ".side"), shell && one(shell, ".column")];
    if (!flow.coversTree || !side || !column) return;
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

  /** The last bubble of the stage is the one the chat goes on from, and it goes aside before it goes down, clear of the face under it. */
  const bringLive = (stage: HTMLElement): void => {
    const [from, to] = [one(stage, LIVE), one(document, `${TALK} ${LIVE}`)];
    if (!from || !to) return;
    const [was, is] = [Opening.boxOf(from), Opening.boxOf(to)];
    const [[x, y], [left, top]] = [Opening.middleOf(was), Opening.middleOf(is)];
    from.style.visibility = "hidden";
    runs.push(
      Opening.move(to, {
        ease: "out",
        frames: [{ offset: 0, scale: `${was.w / is.w} ${was.h / is.h}`, translate: `${x - left}px 0` }],
      }),
      Opening.move(to, { frames: [{ composite: "add", offset: 0, translate: `0 ${y - top}px` }] }),
    );
  };

  // What was said on the stage is there at once, and what Chief of Staff texts after it comes one text at a time.
  const fillWindow = ({ leads }: Landed): void => {
    const landAt = (at: number): number => LEAD.first + at * LEAD.gap + FLIGHT;
    if (flow.isFirst)
      for (const [at, el] of every(document, `${BAR} > *, [data-region="side-find"]`).entries())
        runs.push(Opening.come(el, 200 + at * 45));
    const homes = new Map(leads.map(({ seat }, at) => [seat.closest("[role='treeitem']"), landAt(at)]));
    const rows = every(document, `${TREE} [role="treeitem"]`);
    let late = landAt(0) - 240;
    for (const [at, row] of rows.entries()) {
      const next = rows[at + 1];
      const own = homes.get(row) ?? (next && homes.get(next));
      late = own ? own - (homes.has(row) ? 150 : 240) : late + 45;
      if (flow.coversTree || own) runs.push(Opening.come(row, late));
    }
    for (const el of every(document, `${CHAT} header > *`)) runs.push(Opening.come(el, TEXTS.first - 400));
    let count = 0;
    for (const el of every(document, `${TALK} > :not(${LIVE})`)) {
      const isNew = el.dataset.past !== "true";
      runs.push(Opening.come(el, isNew ? TEXTS.first + count * TEXTS.apart : TEXTS.first - 500));
      if (isNew) count += 1;
    }
  };

  const movesOf = ({ chief, leads }: Landed): Move[] => {
    const flights = leads.map(({ from, lead, seat }, at) => ({
      from,
      height: LEAD.height,
      seat,
      start: (LEAD.first + at * LEAD.gap) / 1000,
      who: { ...lead.look, name: lead.lead, rank: "lead" as const },
    }));
    const first = chief && {
      ...chief,
      height: CHIEF.height,
      start: CHIEF.start / 1000,
      who: { name: "Chief of Staff", rank: "chief" as const },
    };
    return [...flights, ...(first ? [first] : [])].map(({ from, seat, ...rest }) => {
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
    bringLive(stage);
    const flying = new Set([found.chief, ...found.leads].map((face) => face?.from));
    const faces = every(stage, "[data-film] ink-avatar");
    for (const el of [...every(stage, "[data-leaves]"), ...faces.filter((face) => !flying.has(face))])
      runs.push(Opening.leave(el));
    film.value = (root) => ProjectFilms.open(root, { leaving: faces.filter((face) => flying.has(face)), moves });
    flow.phase = "opening";
  };

  return { arrive, film, open };
};
