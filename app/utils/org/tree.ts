import type { Project, TaskState } from "~~/shared/types/task";
import type { TeamBoard } from "~~/shared/types/turn";
import { DomainSeats, type DomainPlaces } from "../../../shared/utils/domain-seats.ts";
import { ProjectFolders } from "../../../shared/utils/project-folders.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { Order } from "../order.ts";
import { Tasks, type TaskMeta } from "../tasks.ts";
import { Rows, type Heard, type Placed } from "./conversation.ts";
import type { Mark, OrgConversation, OrgDomain, OrgInput, OrgOrder, OrgProject, OrgTask, OrgTree } from "./types.ts";

interface Building {
  records: TaskMeta[];
  open: OrgTask[];
  theirs: Placed[];
  heard: Heard;
  order: OrgOrder;
}

interface Levels {
  domains: OrgDomain[];
  tasks: OrgTask[];
  noDomain: OrgTask[];
  adrift: OrgConversation[];
  isLone: boolean;
}

const TASK_MARK: Record<TaskState, Mark> = {
  unassigned: "queued",
  assigned: "queued",
  assessed: "queued",
  running: "idle",
  blocked: "needs",
  waiting: "third",
  finished: "needs",
  archived: "archived",
};

const { byCrew, byLead, conversationOf, isTeamSeat, looseOf, onlineOf, ownedOf, placedOf, rowsOf, sameWord, worst } =
  Rows;

const workOf = (row: OrgConversation, board?: TeamBoard): string => {
  if (!board?.tasks.length) return "";
  if (row.role === "AL") {
    const verified = board.tasks.filter(({ status }) => status === "completed").length;
    return verified === board.tasks.length ? "All verified" : `${verified} of ${board.tasks.length} verified`;
  }
  return board.tasks.find(({ owner, status }) => owner === row.key && status !== "completed")?.subject ?? "";
};

// A running lead outranks its workstream's state and raise, because the exclamation comes back when the turn ends.
const taskOf = (meta: TaskMeta, placed: Placed[], heard: Heard, board?: TeamBoard): OrgTask => {
  const placing = { ...heard, slug: meta.slug, waiting: meta.task.state === "waiting" };
  const leads = placed
    .filter((one) => isTeamSeat(one.title.role) && Titles.belongsTo(one.title, meta.slug))
    .map((one) => {
      const row = conversationOf(one, placing);
      const work = workOf(row, board);
      return work ? { ...row, work } : row;
    })
    .sort(byCrew);
  const online = onlineOf(leads);
  const isRunning = online.some((one) => one.mark === "working");
  const status = isRunning ? "running" : meta.task.state;
  const raised: Mark[] = heard.raised.has(meta.slug) ? ["raised"] : [];
  const own = isRunning ? [] : [TASK_MARK[status], ...raised];
  const mark = worst([...own, ...online.map((one) => one.mark)]) ?? "queued";
  return { meta, status, mark, leads };
};

const projectsOf = (tasks: TaskMeta[], projects: Project[]): Project[] => {
  const known = new Set(projects.map((one) => one.key));
  const strays = new Set(tasks.flatMap((one) => one.task.project ?? []).filter((key) => !known.has(key)));
  return [...projects, ...[...strays].map((key) => ({ key, name: key, token: key, folder: "", folders: [] }))];
};

const wordOf = ({ task }: Pick<TaskMeta, "task">): string => task.domain?.toLowerCase() ?? "";

const placesOf = ({ records, open }: Pick<Building, "records" | "open">): DomainPlaces => ({
  words: new Set(records.map(wordOf)),
  teams: new Map(open.map((one) => [one.meta.slug.toLowerCase(), wordOf(one.meta)])),
});

// A Solution Lead's work on a domain ends with its conversation, so offline it is placed once instead of under each.
const isAdrift = ({ title, session }: Placed, places: DomainPlaces): boolean =>
  title.role === "SL" && !DomainSeats.homeOf(title, places) && session.presence !== "online";

const seatedOf = (building: Building, word: string): Placed[] => {
  const places = placesOf(building);
  return building.theirs.filter((one) => DomainSeats.isSeatedOn(one.title, word, places) && !isAdrift(one, places));
};

const levelsOf = (building: Building): Levels => {
  const { records, open, heard, order, theirs } = building;
  const known = new Set(records.map(wordOf));
  const unfiled = open.filter((one) => !known.has(wordOf(one.meta)));
  if (!records.length) return { domains: [], tasks: open, noDomain: [], adrift: [], isLone: false };
  if (records.length === 1) {
    const tasks = open.filter((one) => known.has(wordOf(one.meta)));
    return { domains: [], tasks, noDomain: unfiled, adrift: [], isLone: tasks.length === 1 };
  }
  const places = placesOf(building);
  const adrift = theirs
    .filter((one) => isAdrift(one, places))
    .sort(byLead)
    .map((one) => conversationOf(one, heard));
  const domains = records.map((meta): OrgDomain => {
    const word = wordOf(meta);
    const teams = Order.arranged({
      items: open.filter((one) => wordOf(one.meta) === word),
      saved: order.streams[meta.slug],
      idOf: (one) => one.meta.slug,
    });
    const leads = seatedOf(building, word)
      .sort(byLead)
      .map((one) => conversationOf(one, heard));
    return { meta, word, leads, teams, mark: worst([...leads, ...teams].map((one) => one.mark)) };
  });
  return { domains, tasks: [], noDomain: unfiled, adrift, isLone: false };
};

const treeOf = ({
  sessions,
  catalogue,
  projects,
  asking = [],
  busy = {},
  unseen = [],
  raised = [],
  order = { projects: [], streams: {} },
  boards = {},
}: OrgInput): OrgTree => {
  const heard: Heard = { asking: new Set(asking), busy, unseen: new Set(unseen), raised: new Set(raised) };
  const inView = sessions.some((session) => typeof session.inView === "boolean");
  const listed = sessions.filter((session) =>
    inView ? session.inView : !session.archived || session.presence === "online",
  );
  const placed = placedOf(listed);
  const owned = ownedOf(listed);
  const untitled = listed.filter((session) => !session.name || !Titles.parse(session.name));
  const tasks = Tasks.withDomains(catalogue);
  const ordered = [...tasks].sort(Tasks.order);
  const all = projectsOf(ordered, projects);
  const keys = all.map((one) => one.key);

  const groups = all.map((project): OrgProject => {
    const theirs = placed.filter((one) => one.title.role !== "EA" && sameWord(one.title.token, project.token));
    const inProject = ordered.filter((one) => one.task.project === project.key);
    const records = inProject.filter((one) => Workstreams.isDomain(one.task));
    const built = inProject
      .filter((one) => !Workstreams.isDomain(one.task))
      .map((one) => taskOf(one, theirs, heard, boards[one.slug]));
    const claimed = new Set(built.flatMap((one) => one.leads.map((row) => row.key)));
    const leads = theirs
      .filter((one) => one.title.role === "DL" || one.title.role === "SL")
      .sort(byLead)
      .map((one) => conversationOf(one, heard));
    const strays = theirs
      .filter((one) => isTeamSeat(one.title.role) && !claimed.has(one.session.key))
      .sort(byLead)
      .map((one) => conversationOf(one, heard));
    const open = built.filter((one) => !Workstreams.isArchived(one.status));
    const archived = built.filter((one) => Workstreams.isArchived(one.status));
    const conversations = [
      ...owned
        .filter((one) => sameWord(one.title.token, project.token))
        .map(({ session, title }) => ({ session, name: title.rest })),
      ...untitled
        .filter((session) => ProjectFolders.holding(all, session.cwd)?.key === project.key)
        .map((session) => ({ session, name: undefined })),
    ]
      .sort((a, b) => Tasks.agentOrder(a.session, b.session))
      .map(({ session, name }) => looseOf(session, heard, name));
    const levels = levelsOf({ records, open, theirs, heard, order });
    const [lead] = leads;
    const isAlone = leads.length === 1 && ![...built, ...strays, ...conversations].length;
    return {
      project,
      tint: Tasks.tintOf(project.key, keys),
      mark: worst([...leads, ...strays, ...open, ...conversations].map((one) => one.mark)),
      leads,
      ...(isAlone && lead ? { alone: lead } : {}),
      ...levels,
      tasks: Order.arranged({ items: levels.tasks, saved: order.streams[project.key], idOf: (one) => one.meta.slug }),
      strays,
      archived,
      conversations,
    };
  });

  const assistants = placed
    .filter((one) => one.title.role === "EA")
    .sort((a, b) => Tasks.agentOrder(a.session, b.session))
    .map((one) => conversationOf(one, heard));
  const seen = new Set([...assistants, ...groups.flatMap(rowsOf)].map((row) => row.key));
  const unplaced = listed
    .filter((session) => !seen.has(session.key))
    .sort(Tasks.agentOrder)
    .map((session) => {
      const role = placed.find((one) => one.session.key === session.key);
      return role ? conversationOf(role, heard) : looseOf(session, heard);
    });
  return {
    assistants,
    inbox: ordered.filter((one) => one.task.state === "unassigned"),
    projects: Order.arranged({ items: groups, saved: order.projects, idOf: (one) => one.project.key }),
    unplaced,
    open: tasks.filter((one) => !Workstreams.isArchived(one.task.state) && !Workstreams.isDomain(one.task)).length,
    conversations: seen.size + unplaced.length,
  };
};

export { treeOf };
