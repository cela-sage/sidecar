import type { Project, TaskState } from "~~/shared/types/task";
import { Titles } from "../../../shared/utils/titles.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { Order } from "../order.ts";
import { Tasks, type TaskMeta } from "../tasks.ts";
import { Rows, type Heard, type Placed } from "./conversation.ts";
import type { Mark, OrgInput, OrgProject, OrgTask, OrgTree } from "./types.ts";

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

const { byLead, byName, conversationOf, isTeamSeat, looseOf, onlineOf, ownedOf, placedOf, sameWord, worst } = Rows;

// A running lead outranks its workstream's state and raise, because the exclamation comes back when the turn ends.
const taskOf = (meta: TaskMeta, placed: Placed[], heard: Heard): OrgTask => {
  const placing = { ...heard, slug: meta.slug, waiting: meta.task.state === "waiting" };
  const leads = placed
    .filter((one) => isTeamSeat(one.title.role) && Titles.belongsTo(one.title, meta.slug))
    .map((one) => conversationOf(one, placing))
    .sort(byName);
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
  return [...projects, ...[...strays].map((key) => ({ key, name: key, token: key, folder: "" }))];
};

const treeOf = ({
  sessions,
  tasks,
  projects,
  asking = [],
  busy = {},
  unseen = [],
  raised = [],
  order = { projects: [], streams: {} },
}: OrgInput): OrgTree => {
  const heard: Heard = { asking: new Set(asking), busy, unseen: new Set(unseen), raised: new Set(raised) };
  const inView = sessions.some((session) => typeof session.inView === "boolean");
  const listed = sessions.filter((session) =>
    inView ? session.inView : !session.archived || session.presence === "online",
  );
  const placed = placedOf(listed);
  const owned = ownedOf(listed);
  const ordered = [...tasks].sort(Tasks.order);
  const all = projectsOf(ordered, projects);
  const keys = all.map((one) => one.key);

  const groups = all.map((project): OrgProject => {
    const theirs = placed.filter((one) => one.title.role !== "EA" && sameWord(one.title.token, project.token));
    const built = ordered.filter((one) => one.task.project === project.key).map((one) => taskOf(one, theirs, heard));
    const claimed = new Set(built.flatMap((one) => one.leads.map((row) => row.key)));
    const leads = theirs
      .filter((one) => !isTeamSeat(one.title.role) || !claimed.has(one.session.key))
      .sort(byLead)
      .map((one) => conversationOf(one, heard));
    const open = built.filter((one) => !Workstreams.isArchived(one.status));
    const conversations = owned
      .filter((one) => sameWord(one.title.token, project.token))
      .sort((a, b) => Tasks.agentOrder(a.session, b.session))
      .map((one) => looseOf(one.session, heard, one.title.rest));
    return {
      project,
      tint: Tasks.tintOf(project.key, keys),
      mark: worst([...leads, ...open, ...conversations].map((one) => one.mark)),
      leads,
      tasks: Order.arranged({ items: open, saved: order.streams[project.key], idOf: (one) => one.meta.slug }),
      archived: built.filter((one) => Workstreams.isArchived(one.status)),
      conversations,
    };
  });

  const assistants = placed
    .filter((one) => one.title.role === "EA")
    .sort((a, b) => Tasks.agentOrder(a.session, b.session))
    .map((one) => conversationOf(one, heard));
  const placedRows = groups.flatMap((group) => [
    ...group.leads,
    ...[...group.tasks, ...group.archived].flatMap((one) => one.leads),
    ...group.conversations,
  ]);
  const seen = new Set([...assistants, ...placedRows].map((row) => row.key));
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
    open: tasks.filter((one) => !Workstreams.isArchived(one.task.state)).length,
    conversations: seen.size + unplaced.length,
  };
};

export { treeOf };
