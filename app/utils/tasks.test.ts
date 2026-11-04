import assert from "node:assert/strict";
import { test } from "node:test";
import type { HistoryEntry } from "../../shared/types/history.ts";
import type { LiveSession, SessionAgent, SessionAgentState, SessionStatus } from "../../shared/types/session.ts";
import type { Busy } from "../../shared/utils/busy.ts";
import { TaskState } from "../../shared/types/task.ts";
import { Workstreams } from "../../shared/utils/workstream.ts";
import { Org, type OrgConversation } from "./org.ts";
import { SpawnPlace } from "./spawn-where.ts";
import { Tasks, type TaskMeta } from "./tasks.ts";
import { Timeline } from "./timeline.ts";

const session = (patch: Partial<LiveSession>): LiveSession => ({
  artifacts: [],
  cwd: "/tmp",
  id: "id",
  key: "aaaaaaaa",
  presence: "online",
  ...patch,
});

test("the strip passes what is behind, marks where it is, and dashes what is ahead", () => {
  const strip = (state: Parameters<typeof Tasks.stepsOf>[0]): string =>
    Tasks.stepsOf(state)
      .map((step) => `${step.label}:${step.kind}`)
      .join(" ");
  assert.equal(strip("running"), "Backlog:past Assigned:past Assessed:past In progress:running Archived:future");
  assert.equal(
    strip("blocked"),
    "Backlog:past Assigned:past Assessed:past In progress:past Blocked:needs Archived:future",
  );
  assert.equal(
    strip("finished"),
    "Backlog:past Assigned:past Assessed:past In progress:past Finished:needs Archived:future",
  );
  assert.equal(
    strip("unassigned"),
    "Backlog:waiting Assigned:future Assessed:future In progress:future Archived:future",
  );
  assert.equal(strip("archived"), "Backlog:past Assigned:past Assessed:past In progress:past Archived:archived");
  assert.deepEqual(
    Tasks.stepsOf("blocked").map((step) => step.state),
    ["unassigned", "assigned", "assessed", "running", undefined, "archived"],
  );
  assert.deepEqual(
    Tasks.stepsOf("running").map((step) => step.joint),
    ["none", "solid", "solid", "primary", "dashed"],
  );
});

test("the history folds runs, puts the divider under what the Domain Lead read, and tells the strip how it got here", () => {
  const lead = "[Cela] IC board lane";
  const entries: HistoryEntry[] = [
    { at: "2026-10-27T09:00:00Z", who: "IC", from: lead, kind: "turn", text: "Started." },
    { at: "2026-10-27T09:10:00Z", who: "DL", kind: "read" },
    { at: "2026-10-27T10:00:00Z", who: "IC", from: lead, kind: "ask", thread: "t1", ask: "escalation", text: "Which model?", options: ["Sonnet"], move: { was: "running", now: "blocked" } },
    { at: "2026-10-27T10:02:00Z", who: "YOU", kind: "decide", thread: "t1", ask: "escalation", text: "Sonnet", option: 1, move: { was: "blocked", now: "running" } },
    { at: "2026-10-27T10:30:00Z", who: "YOU", kind: "content", parts: ["Problem"] },
    { at: "2026-10-27T10:40:00Z", who: "YOU", kind: "content", parts: ["Pain point"] },
    { at: "2026-10-27T11:00:00Z", who: "IC", from: lead, kind: "turn", text: "Laid out the comment." },
    { at: "2026-10-27T12:05:00Z", who: "IC", from: lead, kind: "turn", text: "It works end to end." },
  ];
  const rows = Timeline.rows(entries);
  assert.deepEqual(
    rows.map((row) => `${row.who} ${row.lead}${row.text} [${row.chips.join(", ")}]`),
    [
      "IC It works end to end. [2 turns]",
      "YOU Edited Pain point and Problem. [content change]",
      "YOU You decided: Sonnet [decision, blocked to running]",
      "IC Escalated: Which model? [running to blocked, notified you]",
      "IC Started. [turn]",
    ],
  );
  assert.equal(Timeline.dividerAt(rows, Timeline.readAt(entries)), 0);
  assert.deepEqual(
    Timeline.rows(entries, { decisionsOnly: true }).map((row) => row.text),
    ["Sonnet"],
  );

  const story = Timeline.story(entries, "running");
  assert.deepEqual(story, { settledBy: "YOU" });
  const steps = (state: Parameters<typeof Tasks.stepsOf>[0], told: ReturnType<typeof Timeline.story>): string =>
    Tasks.stepsOf(state, told)
      .slice(3)
      .map((step) => `${step.label}:${step.kind}`)
      .join(" ");
  assert.equal(steps("running", story), "In progress:running Blocked, settled by you:decided Archived:future");

  const told: HistoryEntry[] = [
    { at: "2026-10-27T10:05:00Z", who: "DL", from: lead, kind: "ask", thread: "1", ask: "escalation", text: "Which model?", options: ["Sonnet"], move: { was: "running", now: "blocked" } },
    { at: "2026-10-27T10:20:00Z", who: "DL", from: lead, kind: "decide", thread: "1", ask: "escalation", text: "Sonnet", option: 1, recordedBy: "Sol", move: { was: "blocked", now: "running" } },
  ];
  assert.deepEqual(Timeline.story(told, "running"), { settledBy: "DL", recordedBy: "Sol" });
  assert.equal(steps("running", Timeline.story(told, "running")), "In progress:running Blocked, settled by Sol, on your word:decided Archived:future");
  assert.deepEqual(Timeline.rows(told, { decisionsOnly: true }).map((row) => `${row.lead}${row.text}`), ["Sol, on your word: Sonnet"]);

  const waited: HistoryEntry[] = [
    { at: "2026-10-26T16:40:00Z", who: "IC", kind: "state", move: { was: "running", now: "waiting" }, on: "the accountant", reason: "they confirm" },
    { at: "2026-10-27T16:40:00Z", who: "IC", kind: "state", move: { was: "waiting", now: "running" } },
  ];
  assert.equal(steps("waiting", Timeline.story(waited.slice(0, 1), "waiting")), "In progress:past Waiting on the accountant:waiting Archived:future");
  assert.equal(steps("running", Timeline.story(waited, "running")), "Waited 1 day:past In progress:running Archived:future");
});

test("the tree keeps every archived workstream, and lists only what agent view lists", () => {
  const archived = (slug: string): TaskMeta => ({
    slug,
    title: slug,
    kind: "page",
    format: "md",
    path: `/tmp/${slug}.md`,
    task: { state: "archived", project: "cela" },
  });
  const tree = Org.treeOf({
    projects: [{ key: "cela", name: "Cela", token: "Cela", folder: "/tmp/cela" }],
    sessions: [
      session({ key: "seen", name: "[Cela] sidecar zoom", inView: true }),
      session({ key: "gone", name: "[Cela] sage storybook", inView: false }),
    ],
    tasks: [archived("today"), archived("yesterday"), archived("removed")],
  });
  const [cela] = tree.projects;
  assert.deepEqual(
    cela?.archived.map((one) => one.meta.slug),
    ["removed", "today", "yesterday"],
  );
  assert.deepEqual(
    cela?.conversations.map((one) => one.key),
    ["seen"],
  );
  assert.equal(tree.conversations, 1);
});

test("a tree row's tip is the title and then the description, and the title alone without one", () => {
  const meta: TaskMeta = {
    slug: "org",
    title: "Org",
    kind: "page",
    format: "md",
    path: "/tmp/org.md",
    task: { state: "running", project: "cela" },
  };
  assert.equal(Tasks.tipOf(meta), "Org");
  assert.equal(Tasks.tipOf({ ...meta, description: "Who shows where" }), "Org · Who shows where");
});

test("a dragged order puts projects and workstreams where you left them, a new one follows, and each keeps its tint", () => {
  const stream = (slug: string, state: TaskState): TaskMeta => ({
    slug,
    title: slug,
    kind: "page",
    format: "md",
    path: `/tmp/${slug}.md`,
    task: { state, project: "cela" },
  });
  const input = {
    projects: [
      { key: "cela", name: "Cela", token: "Cela", folder: "/tmp/cela" },
      { key: "ac", name: "Acme", token: "Acme", folder: "/tmp/ac" },
      { key: "sage", name: "Sage", token: "Sage", folder: "/tmp/sage" },
    ],
    sessions: [],
    tasks: [stream("a", "running"), stream("b", "finished"), stream("c", "running")],
  };
  const shape = (tree: ReturnType<typeof Org.treeOf>): string[] =>
    tree.projects.map(({ project, tint, tasks }) => [project.key, tint, ...tasks.map((one) => one.meta.slug)].join(" "));
  assert.deepEqual(shape(Org.treeOf(input)), ["cela blue b a c", "ac violet", "sage cyan"]);
  const order = { projects: ["ac", "cela"], streams: { cela: ["c", "a"] } };
  assert.deepEqual(shape(Org.treeOf({ ...input, order })), ["ac violet", "cela blue c a b", "sage cyan"]);
});

test("a conversation points at its own project's conversations alone, and one outside every project at everyone", () => {
  const board: TaskMeta = {
    slug: "board",
    title: "Board",
    kind: "page",
    format: "md",
    path: "/tmp/board.md",
    task: { state: "running", project: "cela" },
  };
  const tree = Org.treeOf({
    projects: [
      { key: "cela", name: "Cela", token: "Cela", folder: "/tmp/cela" },
      { key: "ac", name: "Acme", token: "Acme", folder: "/tmp/ac" },
    ],
    sessions: [
      session({ key: "dlcela", name: "[Cela] DL sidecar plan" }),
      session({ key: "icboard", name: "[Cela] IC board build" }),
      session({ key: "chatcela", name: "[Cela] zoom the sidecar" }),
      session({ key: "dlother", name: "[Acme] DL db plan" }),
      session({ key: "chatother", name: "[Acme] ACME-506 db" }),
      session({ key: "assistant", name: "[meta] EA triage" }),
    ],
    tasks: [board],
  });
  const keys = (key: string): string[] => Org.mentionable(tree, key).map((one) => one.key).sort();
  assert.deepEqual(keys("icboard"), ["chatcela", "dlcela"]);
  assert.deepEqual(keys("dlother"), ["chatother"]);
  assert.deepEqual(keys("assistant"), ["dlcela", "dlother", "icboard"]);
});

test("a running task whose Individual Contributors are idle does not spin, and one spins only while the bus says a lead is doing", () => {
  const running: TaskMeta = {
    slug: "board",
    title: "Board",
    kind: "page",
    format: "md",
    path: "/tmp/board.md",
    task: { state: "running", project: "cela" },
  };
  const input = {
    projects: [{ key: "cela", name: "Cela", token: "Cela", folder: "/tmp/cela" }],
    sessions: [session({ key: "lead", name: "[Cela] IC board build", status: "busy" })],
    tasks: [running],
  };
  const markOf = (tree: ReturnType<typeof Org.treeOf>): string | undefined => tree.projects[0]?.tasks[0]?.mark;
  assert.equal(markOf(Org.treeOf(input)), "idle");
  assert.equal(markOf(Org.treeOf({ ...input, busy: { lead: { doing: true, asking: false } } })), "working");
  assert.equal(markOf(Org.treeOf({ ...input, busy: { lead: { doing: true, asking: true } } })), "needs");
});

test("a lead with its turn open shows working over an escalation and a raise, and a question or a permission prompt it holds still reads needs", () => {
  const blocked: TaskMeta = {
    slug: "palette",
    title: "Palette",
    kind: "page",
    format: "md",
    path: "/tmp/palette.md",
    task: { state: "blocked", project: "cela" },
  };
  const input = {
    projects: [{ key: "cela", name: "Cela", token: "Cela", folder: "/tmp/cela" }],
    sessions: [session({ key: "sol", name: "[Cela] IC palette tokens" })],
    tasks: [blocked],
    asking: ["[Cela] IC palette tokens"],
    raised: ["palette"],
  };
  const marks = (sol?: Busy, status?: SessionStatus): string => {
    const sessions = [session({ key: "sol", name: "[Cela] IC palette tokens", ...(status ? { status } : {}) })];
    const one = Org.treeOf({ ...input, sessions, busy: sol ? { sol } : {} }).projects[0]?.tasks[0];
    return `${one?.mark} ${one?.leads[0]?.mark}`;
  };
  assert.equal(marks({ doing: true, asking: false }), "working working");
  assert.equal(marks(), "raised needs");
  assert.equal(marks({ doing: true, asking: true }), "raised needs");
  assert.equal(marks({ doing: true, asking: false }, "waiting"), "raised needs");
});

test("a lead reads working while any specialist works, its tip says which, and an offline lead's specialists read offline", () => {
  const agent = (name: string, state: SessionAgentState): SessionAgent => ({
    id: `a${name}`,
    name,
    color: "blue",
    state,
  });
  const fanned = [agent("hier", "working"), agent("cast", "idle"), agent("files", "idle")];
  const tree = Org.treeOf({
    projects: [{ key: "cela", name: "Cela", token: "Cela", folder: "/tmp/cela" }],
    sessions: [
      session({ key: "fans", name: "[Cela] IC board fans", agents: fanned }),
      session({ key: "own", name: "[Cela] IC board own", agents: [agent("cast", "idle")] }),
      session({ key: "asks", name: "[Cela] IC board asks", status: "waiting", agents: fanned }),
      session({ key: "gone", name: "[Cela] IC board gone", presence: "offline", agents: fanned }),
    ],
    busy: { own: { doing: true, asking: false } },
    tasks: [
      {
        slug: "board",
        title: "Board",
        kind: "page",
        format: "md",
        path: "/tmp/board.md",
        task: { state: "running", project: "cela" },
      },
    ],
  });
  const leads = tree.projects[0]?.tasks[0]?.leads ?? [];
  assert.deepEqual(
    leads.map((one) => `${one.name} ${one.mark} ${one.doing ?? "-"}`),
    [
      "asks needs Working: 1 of 3 specialists",
      "fans working Working: 1 of 3 specialists",
      "own working Working: its own turn",
      "gone offline -",
    ],
  );
  assert.deepEqual(
    leads.at(-1)?.agents?.map((one) => one.state),
    ["offline", "offline", "offline"],
  );
});

test("a finished turn nobody opened draws a dot in place of the check, and a question, a wait or a turn open outrank it", () => {
  const meta = (slug: string, state: TaskMeta["task"]["state"]): TaskMeta => ({
    slug,
    title: slug,
    kind: "page",
    format: "md",
    path: `/tmp/${slug}.md`,
    task: { state, project: "cela" },
  });
  const input = {
    projects: [{ key: "cela", name: "Cela", token: "Cela", folder: "/tmp/cela" }],
    sessions: [
      session({ key: "loose", name: "[Cela] sidecar zoom" }),
      session({ key: "lead", name: "[Cela] IC board build" }),
      session({ key: "held", name: "[Cela] IC held build" }),
    ],
    tasks: [meta("board", "running"), meta("held", "waiting")],
    unseen: ["loose", "lead", "held"],
  };
  const markOf = (key: string, patch: Partial<Parameters<typeof Org.treeOf>[0]> = {}): string | undefined =>
    Org.placeOf(Org.treeOf({ ...input, ...patch }), key)?.row.mark;

  assert.deepEqual(
    ["loose", "lead", "held"].map((key) => markOf(key)),
    ["unseen", "unseen", "third"],
  );
  assert.equal(Org.treeOf(input).projects[0]?.tasks.find((one) => one.meta.slug === "board")?.mark, "unseen");
  assert.equal(markOf("lead", { unseen: [] }), "idle");
  assert.equal(markOf("lead", { busy: { lead: { doing: true, asking: false } } }), "working");
  assert.equal(markOf("lead", { busy: { lead: { doing: true, asking: true } } }), "needs");
  assert.equal(markOf("loose", { busy: { loose: { doing: true, asking: true } } }), "waits");
});

test("a finished task heads the list with the needs-you mark, and a lead with a turn open shows its task In progress", () => {
  const meta = (slug: string, state: TaskMeta["task"]["state"]): TaskMeta => ({
    slug,
    title: slug,
    kind: "page",
    format: "md",
    path: `/tmp/${slug}.md`,
    task: { state, project: "cela" },
  });
  const input = {
    projects: [{ key: "cela", name: "Cela", token: "Cela", folder: "/tmp/cela" }],
    sessions: [
      session({ key: "board", name: "[Cela] IC board build" }),
      session({ key: "old", name: "[Cela] IC old build" }),
    ],
    tasks: [meta("calm", "running"), meta("old", "archived"), meta("board", "finished")],
  };
  const shown = (busy: Record<string, { doing: boolean; asking: boolean }>): string[][] => {
    const [cela] = Org.treeOf({ ...input, busy }).projects;
    return [
      cela?.tasks.map((one) => `${one.meta.slug}:${one.status}:${one.mark}`) ?? [],
      cela?.archived.map((one) => one.meta.slug) ?? [],
    ];
  };
  assert.deepEqual(shown({}), [["board:finished:needs", "calm:running:idle"], ["old"]]);

  const working = { doing: true, asking: false };
  assert.deepEqual(shown({ board: working, old: working }), [
    ["board:running:working", "calm:running:idle", "old:running:working"],
    [],
  ]);
  assert.equal(Org.statusOf(Org.treeOf({ ...input, busy: { old: working } }), "old"), "running");
  assert.equal(Org.treeOf(input).projects[0]?.mark, "needs");

  const [raised] = Org.treeOf({ ...input, raised: ["calm"] }).projects;
  assert.equal(raised?.tasks.find((one) => one.meta.slug === "calm")?.mark, "raised");
  assert.equal(raised?.mark, "raised");

  const at = "2026-10-29T09:00:00Z";
  const marked: HistoryEntry = { at, who: "YOU", kind: "state", move: { was: "finished", now: "archived" } };
  assert.deepEqual(Timeline.story([marked], "archived"), { archived: { at, who: "YOU" } });
});

test("a restored workstream returns to the state it was archived from, and to finished when the history never says", () => {
  const at = "2026-10-29T09:00:00Z";
  const move = (was: TaskMeta["task"]["state"], now: TaskMeta["task"]["state"]): HistoryEntry => ({
    at,
    who: "YOU",
    kind: "state",
    move: { was, now },
  });
  const entries = [
    move("running", "finished"),
    move("finished", "archived"),
    move("archived", "running"),
    move("running", "archived"),
  ];
  assert.equal(Tasks.stateBeforeArchive(entries), "running");
  assert.equal(Tasks.stateBeforeArchive(entries.slice(0, 2)), "finished");
  assert.equal(Tasks.stateBeforeArchive([]), "finished");
  assert.deepEqual(
    TaskState.filter((one) => Workstreams.isArchived(one)),
    ["archived"],
  );
});

test("the org tree puts each role where it works, sorts offline agents after the online by name, archives what is done and files your own conversations by their prefix", () => {
  const meta = (slug: string, state: TaskMeta["task"]["state"], project?: string, lead?: string): TaskMeta => ({
    slug,
    title: slug,
    kind: "page",
    format: "md",
    path: `/tmp/${slug}.md`,
    task: { state, ...(project ? { project } : {}), ...(lead ? { lead } : {}) },
  });
  const projects = [
    { key: "cela", name: "Cela", token: "Cela", folder: "/tmp/cela" },
    { key: "meta", name: "meta", token: "meta", folder: "/tmp" },
  ];
  const sessions = [
    session({ key: "ea", name: "[meta] EA daily triage", status: "busy" }),
    session({ key: "dl", name: "[Cela] DL sidecar plan", status: "waiting" }),
    session({ key: "sl", name: "[Cela] SL sidecar-task-board design" }),
    session({
      key: "fol",
      name: "[Cela] IC sidecar-task-board follower",
      status: "busy",
      agents: [{ id: "adesigner-1", name: "designer", color: "blue", state: "idle" }],
    }),
    session({ key: "lane", name: "[Cela] IC sidecar-task-board lane", agent: { name: "Aya", icon: 5 } }),
    session({ key: "loop", name: "[Cela] IC sidecar-task-board loop", presence: "offline" }),
    session({ key: "gone", name: "[Cela] IC sidecar-task-board titles", presence: "offline", archived: true }),
    session({ key: "own", name: "contracts guide", status: "busy" }),
    session({ key: "zoom", name: "[Cela] sidecar macOS zoom", status: "waiting" }),
    session({ key: "ops", name: "[Ops] rollout review" }),
  ];
  const tree = Org.treeOf({
    sessions,
    projects,
    asking: ["[Cela] IC sidecar-task-board lane"],
    busy: Object.fromEntries(["ea", "fol", "own", "loop"].map((key) => [key, { doing: true, asking: false }])),
    tasks: [
      meta("sidecar-task-board", "running", "cela", "[Cela] IC sidecar-task-board lane"),
      meta("session-title-rule", "archived", "cela"),
      meta("settings-hook", "unassigned"),
    ],
  });
  const row = (one: OrgConversation): string => `${one.role} ${one.name} ${one.mark}`;
  assert.deepEqual(tree.assistants.map(row), ["EA daily triage working"]);
  assert.deepEqual(
    tree.inbox.map((one) => one.slug),
    ["settings-hook"],
  );
  const [cela, metaProject] = tree.projects;
  assert.deepEqual(cela?.leads.map(row), ["DL sidecar plan waits", "SL sidecar-task-board design idle"]);
  const [board] = cela?.tasks ?? [];
  assert.equal(board?.mark, "needs");
  assert.deepEqual(board?.leads.map(row), ["IC lane needs", "IC follower working", "IC loop offline"]);
  assert.deepEqual(
    board?.leads.map((one) => one.agent),
    [{ name: "Aya", icon: 5 }, undefined, undefined],
  );
  assert.deepEqual(
    board?.leads.map((one) => one.agents?.map((agent) => agent.name)),
    [undefined, ["designer"], undefined],
  );
  assert.deepEqual(
    cela?.archived.map((one) => `${one.meta.slug} ${one.mark}`),
    ["session-title-rule archived"],
  );
  assert.deepEqual(Org.mentionable(tree, "dl").map((one) => one.key).sort(), ["fol", "lane", "sl", "zoom"]);
  assert.deepEqual(
    cela?.conversations.map((one) => `${one.name} ${one.mark}`),
    ["sidecar macOS zoom waits"],
  );
  assert.equal(cela?.mark, "needs");
  assert.equal(metaProject?.mark, undefined);
  assert.equal(tree.open, 2);
  assert.deepEqual(
    tree.unplaced.map((one) => `${one.role ?? "-"} ${one.name} ${one.mark}`),
    ["- contracts guide working", "- [Ops] rollout review idle"],
  );
  assert.equal(tree.conversations, 9);

  assert.deepEqual(
    ["fol", "sl", "ea", "ops", "nope", "loop"].map((key) => {
      const place = Org.placeOf(tree, key);
      return place ? `${place.row.name} ${place.group?.project.key ?? "-"}` : "none";
    }),
    [
      "follower cela",
      "sidecar-task-board design cela",
      "daily triage -",
      "[Ops] rollout review -",
      "none",
      "loop cela",
    ],
  );
  assert.equal(Org.titles(tree).get("[Cela] IC sidecar-task-board follower"), "fol");
  assert.equal(Org.titles(tree).get("[meta] EA daily triage"), "ea");

  assert.deepEqual(
    ["fol", "sl", "dl", "zoom", "ea", "nope"].map((key) => SpawnPlace.of(tree, key)),
    [
      { slug: "sidecar-task-board", project: "cela" },
      { slug: "sidecar-task-board", project: "cela" },
      { project: "cela" },
      { project: "cela" },
      {},
      {},
    ],
  );
});

test("a title two conversations share names neither of them", () => {
  const tree = Org.treeOf({
    sessions: [session({ key: "one", name: "[Ops] review" }), session({ key: "two", name: "[Ops] review" })],
    projects: [],
    tasks: [],
  });
  assert.equal(Org.titles(tree).has("[Ops] review"), false);
});

test("a conversation reads the claude agents state off its lane, and off its status without one", () => {
  assert.equal(Tasks.agentStateOf(session({ lane: { name: "blocked" } })), "needs input");
  assert.equal(Tasks.agentStateOf(session({ lane: { name: "working" } })), "working");
  assert.equal(Tasks.agentStateOf(session({ lane: { name: "done" }, status: "busy" })), "idle");
  assert.equal(Tasks.agentStateOf(session({ status: "busy" })), "working");
  assert.equal(Tasks.agentStateOf(session({ status: "idle" })), "idle");
});
