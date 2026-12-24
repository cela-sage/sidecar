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
  /** The avatar of each lead in the tree, by the lead's own avatar on the last screen. */
  leads: { from: HTMLElement; lead: LeadStart; seat: HTMLElement }[];
  chief?: { from: HTMLElement; seat: HTMLElement };
}

const FLIGHT = 600;
const LEAD = { first: 160, gap: 70, height: 70 };
const CHIEF = { height: 56, start: 200 };
const WAIT_FRAMES = 180;

const one = (root: ParentNode, selector: string): HTMLElement | undefined =>
  root.querySelector<HTMLElement>(selector) ?? undefined;
const every = (root: ParentNode, selector: string): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(selector)];
const frame = (): Promise<number> => new Promise((done) => requestAnimationFrame(done));

const DOOR = '[data-region="ask-door"]';
const BAR = '[data-region="item-bar"]';
const TREE = '[data-region="org-tree"]';

/** The last screen opens into the window: its button becomes the prompt, its panel parts, and everyone jumps to the seat they keep. */
export const useProjectOpening = (): ProjectOpening => {
  const creation = $projectCreation();
  const door = $door();
  const flow = $projectFlow();
  const np = $newProject();
  const rules = $projectRule();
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
    creation.clear();
    flow.phase = "idle";
    door.compose("");
  };

  const landedOn = (stage: HTMLElement): Landed => {
    const seated = (creation.made?.leads ?? []).flatMap((lead) => {
      const from = one(stage, `[data-film="${CSS.escape(lead.lead)}"]`);
      const seat = lead.key
        ? one(document, `${TREE} [data-conversation="${CSS.escape(lead.key)}"] ink-avatar`)
        : undefined;
      return from && seat ? [{ from, lead, seat }] : [];
    });
    const [from, seat] = [one(stage, '[data-film="Chief of Staff"]'), one(document, `${DOOR} header ink-avatar`)];
    return { leads: seated, ...(from && seat ? { chief: { from, seat } } : {}) };
  };

  // The tree and the door draw what was just made a few frames later, and a lead that never shows is not waited for.
  const landed = async (stage: HTMLElement): Promise<Landed> => {
    const started = creation.made?.leads.filter(({ state }) => state === "started").length ?? 0;
    let found = landedOn(stage);
    for (let count = 0; count < WAIT_FRAMES && (!found.chief || found.leads.length < started); count += 1) {
      await frame();
      found = landedOn(stage);
    }
    return found;
  };

  const partPanel = (stage: HTMLElement): void => {
    const shell = stage.closest(".shell");
    const [side, column] = [shell && one(shell, ".side"), shell && one(shell, ".column")];
    if (!flow.coversTree || !side || !column) return;
    const [from, left, right] = [stage, side, column].map(Opening.boxOf);
    if (!from || !left || !right) return;
    const cut = left.x + left.w - from.x;
    const tall = { height: `${from.h}px`, offset: 0 };
    runs.push(
      Opening.move(side, {
        frames: [{ ...tall, translate: `${from.x - left.x}px ${from.y - left.y}px`, width: `${cut}px` }],
      }),
      Opening.move(column, {
        frames: [
          {
            ...tall,
            left: `${from.x + cut - right.x}px`,
            top: `${from.y - right.y}px`,
            width: `${from.w - cut}px`,
          },
        ],
      }),
    );
  };

  const openPrompt = (stage: HTMLElement): void => {
    const [button, prompt] = [one(stage, ".open"), one(document, `${DOOR} .ink-composer`)];
    if (!button || !prompt) return;
    const [from, to] = [button, prompt].map(Opening.boxOf);
    if (!from || !to) return;
    const fill = getComputedStyle(prompt).backgroundColor;
    runs.push(
      Opening.move(prompt, {
        frames: [
          {
            backgroundColor: getComputedStyle(button).backgroundColor,
            height: `${from.h}px`,
            minHeight: `${from.h}px`,
            offset: 0,
            translate: `${from.x - to.x}px ${from.y - to.y}px`,
            width: `${from.w}px`,
          },
          { backgroundColor: fill, offset: 0.55 },
        ],
      }),
      Opening.move(button, { ease: "out", frames: [{ offset: 1, opacity: 0 }], ms: Motion.duration("quick") }),
      ...[...prompt.children].map((part) =>
        Opening.move(part, { at: 360, ease: "out", frames: [{ offset: 0, opacity: 0 }], ms: 320 }),
      ),
    );
  };

  const openDoor = (): void => {
    const panel = one(document, DOOR);
    if (!panel) return;
    const bare = { backgroundColor: "transparent", borderColor: "transparent", boxShadow: "none", offset: 0 };
    runs.push(Opening.move(panel, { frames: [bare] }));
  };

  // The name goes up to where the window keeps it, and the rest of the sentence drops through its masks.
  const sendName = (stage: HTMLElement, air: HTMLElement): void => {
    const words = every(stage, ".title .word");
    const seat = one(document, `${BAR} .ink-chip__value`);
    const count = np.draft.name.trim().split(/\s+/).length;
    for (const [at, word] of words.slice(count).entries())
      runs.push(Opening.move(word, { at: at * 40, ease: "in", frames: [{ offset: 1, translate: "0 115%" }], ms: 240 }));
    for (const word of words.slice(0, count)) {
      const [from, to] = [word, seat ?? word].map(Opening.boxOf);
      if (!from || !to) continue;
      const flying = document.createElement("span");
      const { color, font, fontSize, letterSpacing } = getComputedStyle(word);
      const scale = seat ? parseFloat(getComputedStyle(seat).fontSize) / parseFloat(fontSize) : 1;
      flying.textContent = word.textContent;
      Object.assign(flying.style, { color, font, left: `${from.x}px`, letterSpacing, top: `${from.y}px` });
      air.append(flying);
      word.style.visibility = "hidden";
      const over = `${to.x - from.x}px ${to.y - from.y + (to.h - from.h * scale) / 2}px`;
      const look = seat ? getComputedStyle(seat).color : color;
      runs.push(
        Opening.move(flying, {
          frames: [{ color: look, letterSpacing: "0", offset: 1, scale, translate: over }],
          ms: 640,
        }),
      );
      if (seat) runs.push(Opening.move(flying, { at: 640, frames: [{ offset: 1, opacity: 0 }], ms: 1 }));
    }
    if (seat) runs.push(Opening.move(seat, { at: 640, frames: [{ offset: 0, opacity: 0 }], ms: 1 }));
  };

  const fillWindow = ({ leads }: Landed): void => {
    const shell = (selector: string, start: number): void => {
      for (const [at, el] of every(document, selector).entries()) runs.push(Opening.come(el, start + at * 45));
    };
    const landAt = (at: number): number => LEAD.first + at * LEAD.gap + FLIGHT;
    if (flow.isFirst) {
      shell(`${BAR} > *`, 200);
      shell(".ink-rail", 300);
      shell(".ink-statusbar > *", 400);
    }
    const homes = new Map(leads.map(({ seat }, at) => [seat.closest("[role='treeitem']"), landAt(at)]));
    const rows = every(document, `${TREE} [role="treeitem"]`);
    let late = landAt(0) - 240;
    for (const [at, row] of rows.entries()) {
      const next = rows[at + 1];
      const own = homes.get(row) ?? (next && homes.get(next));
      late = own ? own - (homes.has(row) ? 150 : 240) : late + 45;
      if (flow.coversTree || own) runs.push(Opening.come(row, late));
    }
    const talk = every(document, `[data-region="channel-front"] > * > *, ${DOOR} header > *, ${DOOR} .status > *`);
    for (const [at, el] of talk.entries())
      if (!el.matches("ink-avatar")) runs.push(Opening.come(el, landAt(0) + 60 + at * 45));
  };

  const movesOf = ({ chief, leads }: Landed): Move[] => {
    const jumps = leads.map(({ from, lead, seat }, at) => ({
      from,
      height: LEAD.height,
      seat,
      start: (LEAD.first + at * LEAD.gap) / 1000,
      who: { name: lead.lead, rank: "lead" as const },
    }));
    const last = chief && {
      ...chief,
      height: CHIEF.height,
      start: CHIEF.start / 1000,
      who: { name: "Chief of Staff", rank: "chief" as const },
    };
    return [...jumps, ...(last ? [last] : [])].map(({ from, seat, ...rest }) => {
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
    const air = one(stage.ownerDocument, "[data-air]");
    if (Motion.isReduced() || !air) return arrive();
    const moves = movesOf(found);
    seats = moves.map(({ seat }) => seat);
    openPrompt(stage);
    openDoor();
    partPanel(stage);
    sendName(stage, air);
    fillWindow(found);
    for (const el of every(stage, ".lead > :not(ink-avatar), .top > *")) runs.push(Opening.leave(el));
    const jumping = new Set([found.chief, ...found.leads].map((one) => one?.from));
    const leaving = every(stage, "ink-avatar").filter((face) => jumping.has(face));
    for (const face of every(stage, "ink-avatar")) if (!jumping.has(face)) runs.push(Opening.leave(face));
    film.value = (root) => ProjectFilms.open(root, { leaving, moves });
    flow.phase = "opening";
  };

  return { arrive, film, open };
};
