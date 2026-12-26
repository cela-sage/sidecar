import type { Film, Who } from "@cela/design/film";
import { delay } from "es-toolkit";
import type { TemplateRef } from "vue";
import type { Project } from "~~/shared/types/workstream/state";
import type { LeaveColumn, LeaveLead, LeaveSeat } from "~/utils/project";
import type { OrgConversation, OrgProject } from "~/utils/org/seat";

export interface ProjectLeavingOptions {
  /** Holds the picture of the sidebar that slides out. */
  aside: TemplateRef<HTMLElement>;
  panel: TemplateRef<HTMLElement>;
}

export interface ProjectLeaving {
  film: (root: HTMLElement) => Film;
  /** The last screen stands, so the user can press on. */
  isStanding: Readonly<Ref<boolean>>;
}

const SIDE = '[data-region="workspace-tree"]';
const TREE = '[data-region="org-tree"]';
const LEAD = '[data-region="lead-place"] ink-avatar';
const PANES = '[data-region="panes"]';
const SHELF = 7;
const FACE = 28;
const MOVE = { at: 150, corner: 12, fade: 200, uncover: 650 };
const CLEARED_MS = 300;

const one = (root: ParentNode, selector: string): HTMLElement | undefined =>
  root.querySelector<HTMLElement>(selector) ?? undefined;
const faceOfRow = (key: string): string => `[data-conversation="${CSS.escape(key)}"] ink-avatar`;

const seatOf = (el: Element | undefined, list: Element | undefined): LeaveSeat | undefined => {
  if (!el || !list) return undefined;
  const [box, view] = [Opening.boxOf(el), Opening.boxOf(list)];
  const at = Opening.middleOf(box);
  return { at, isSeen: at[1] > view.y && at[1] < view.y + view.h, size: box.w || FACE };
};

const leadSeat = (): LeaveSeat | undefined => {
  const list = one(document, TREE);
  return list && seatOf(one(list, LEAD), list);
};

const whoLeads = ({ lead: { color, name } = { name: ROLE_NAME.PL } }: Project): Who =>
  faceOf({ name, role: "PL", ...filled({ color }) });

// A row that is folded away jumps out of the row that holds it.
const columnsOf = (group: OrgProject, home: LeaveSeat): LeaveColumn[] => {
  const list = one(document, TREE);
  const rowOf = (slug = ""): HTMLElement | undefined => list && one(list, `[data-id="${CSS.escape(slug)}"] .lead`);
  const leaverOf = (row: OrgConversation, domain?: string): LeaveColumn["people"][number] => {
    const face = seatOf(list && one(list, faceOfRow(row.key)), list);
    const folded = seatOf(rowOf(row.slug) ?? rowOf(domain), list) ?? home;
    return {
      key: row.key,
      seat: face ?? { ...folded, isSeen: false, size: FACE },
      who: faceOf({ ...row.agent, name: row.agent?.name ?? row.name, role: row.role }),
    };
  };
  const domains = group.domains.map(({ leads, meta, teams }) => ({
    name: meta.title,
    people: [...leads, ...teams.flatMap((team) => team.leads)].map((row) => leaverOf(row, meta.slug)),
  }));
  const loose = { name: "", people: group.conversations.map((row) => leaverOf(row)) };
  return [...domains, loose].filter(({ people }) => people.length);
};

/** The sidebar slides out as the project's people jump out of it, and the next project's slides in once the user presses on. */
export const useProjectLeaving = ({ aside, panel }: ProjectLeavingOptions): ProjectLeaving => {
  const leaving = $leaving();
  const front = $frontProject();
  const sidecar = $sidecar();
  const { flow } = $project();
  const task = $task();
  const tree = useOrgTree();
  const isStanding = ref(leaving.show.phase === "gone");
  const group = tree.value.projects.find((one) => one.project.key === leaving.project?.key);
  const home: LeaveSeat = leadSeat() ?? { at: [0, 0], isSeen: false, size: FACE };
  const columns = group ? columnsOf(group, home) : [];
  const folders = (leaving.project?.folders ?? []).slice(0, SHELF).map((path) => path.split("/").at(-1) ?? path);
  const side = one(document, SIDE);
  const picture = side?.cloneNode(true);
  const scrolled = one(document, TREE)?.scrollTop ?? 0;
  let next: (LeaveLead & { face: HTMLElement }) | undefined;
  let runs: Animation[] = [];

  // Where the chat stands in the window, as a clip of the panel, and how far the sidebar is from there to the edge.
  const chatOf = (): { clip: string; left: number } | undefined => {
    const panes = one(document, PANES);
    if (!panes || !panel.value) return undefined;
    const [all, own] = [Opening.boxOf(panel.value), Opening.boxOf(panes)];
    const [right, bottom] = [all.x + all.w - own.x - own.w, all.y + all.h - own.y - own.h];
    const left = own.x - all.x;
    return { clip: `inset(0 ${right}px ${bottom}px ${left}px round 0 0 0 ${MOVE.corner}px)`, left };
  };

  // The panel starts as the chat's own surface, so what is seen is the chat growing over the window.
  const makeRoom = (): void => {
    const chat = chatOf();
    if (!panel.value || !chat) return;
    runs.push(
      Opening.move(panel.value, { ease: "out", frames: [{ offset: 0, opacity: 0 }], ms: MOVE.fade }),
      Opening.move(panel.value, {
        at: MOVE.at,
        frames: [{ clipPath: chat.clip }, { clipPath: "inset(0 0 0 0 round 0 0 0 0)" }],
      }),
    );
    if (!(picture instanceof HTMLElement) || !aside.value) return;
    picture.inert = true;
    aside.value.style.width = `${chat.left}px`;
    aside.value.append(picture);
    const list = one(picture, TREE);
    if (list) list.scrollTop = scrolled;
    runs.push(Opening.move(picture, { at: MOVE.at, frames: [{ offset: 1, translate: `${-chat.left}px 0` }] }));
  };

  const hideFaces = (): void => {
    if (!(picture instanceof HTMLElement)) return;
    for (const face of [LEAD, ...columns.flatMap(({ people }) => people.map(({ key }) => faceOfRow(key)))])
      one(picture, face)?.style.setProperty("visibility", "hidden");
  };

  const giveBack = (): void => {
    const chat = chatOf();
    const face = one(document, `${TREE} ${LEAD}`);
    const seat = leadSeat();
    if (!panel.value || !aside.value || !chat || !side) return;
    if (face && seat && front.project) {
      next = { face, seat, who: whoLeads(front.project) };
      face.style.visibility = "hidden";
    }
    aside.value.hidden = true;
    runs.push(
      Opening.move(side, { at: MOVE.at, frames: [{ offset: 0, translate: `${-chat.left}px 0` }] }),
      Opening.move(panel.value, {
        at: MOVE.at,
        frames: [{ clipPath: "inset(0 0 0 0 round 0 0 0 0)" }, { clipPath: chat.clip }],
      }),
      Opening.move(panel.value, { at: MOVE.uncover, ease: "out", frames: [{ offset: 1, opacity: 0 }], ms: MOVE.fade }),
    );
  };

  const finish = (): void => leaving.next("idle");

  const pace = leavePace({
    columns: columns.map(({ people }) => people.map(({ key }) => key)),
    onOver: finish,
    onStand: () => (isStanding.value = true),
  });

  const film = (root: HTMLElement): Film => {
    const { project } = leaving;
    if (!project) throw new Error("no project is leaving");
    hideFaces();
    return ProjectFilms.leave(root, {
      columns,
      folders,
      lead: { seat: home, who: whoLeads(project) },
      nextOf: () => next,
      pace,
      statesOf: () => ({
        isClosing: leaving.show.phase === "closing",
        isGone: leaving.show.phase !== "leaving",
        isRemoved: (key) => !sidecar.sessionOf(key),
      }),
    });
  };

  // The first run stands on the same empty ground, so it opens under the last screen once its words are gone.
  const toFirstRun = async (): Promise<void> => {
    await delay(CLEARED_MS);
    flow.isFirst = true;
    await nextTick();
    finish();
  };

  watch(
    () => leaving.show.phase,
    (phase) => {
      if (phase !== "closing") return;
      if (Motion.isReduced()) finish();
      else if (task.projects.length) giveBack();
      else void toFirstRun();
    },
  );

  onMounted(() => {
    if (!Motion.isReduced()) makeRoom();
  });

  onBeforeUnmount(() => {
    if (next) next.face.style.visibility = "";
    for (const run of runs) run.cancel();
    runs = [];
  });

  return { film, isStanding };
};
