import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Stamp } from "../../../lib/sidecar/stamp.ts";
import { HistoryLines } from "../../../shared/utils/history.ts";
import { TaskCommand } from "../../../bin/task.ts";
import { TaskHistory } from "./history.ts";
import { TaskLane } from "./lane.ts";
import { TaskNotice } from "./notice.ts";
import { TaskTrash } from "./trash.ts";

const home = mkdtempSync(join(tmpdir(), "lane-"));
process.env.CLAUDE_CONFIG_DIR = home;
process.env.CLAUDE_BIN = join(home, "no-such-claude");
const artifacts = join(home, "sidecar", "artifacts");
mkdirSync(artifacts, { recursive: true });

const task = (slug: string, state: string): string => {
  const path = join(artifacts, `${slug}.md`);
  writeFileSync(
    path,
    `<!-- artifact\nslug:    ${slug}\ntitle:   Board\nproject: cela\nstate:   ${state}\n-->\n# Board\n\n## Solution\n\nThe Domain Lead spawns an Individual Contributor.\n`,
  );
  return path;
};

const stateOf = (path: string): string | undefined => Stamp.fields(readFileSync(path, "utf8")).state;
const lead = { who: "IC" as const, from: "[Cela] IC board lane" };

test("an escalation blocks the task, the user's pick settles it back to running, and a hire never blocks", () => {
  const path = task("board", "running");
  const { thread } = TaskLane.escalate({
    given: "board",
    caller: lead,
    kind: "escalation",
    text: "Which model runs an Individual Contributor?",
    options: ["Sonnet", "Opus"],
    quote: "The Domain Lead spawns an Individual Contributor.",
  });
  assert.equal(stateOf(path), "blocked");
  assert.deepEqual(thread.anchor, { quote: "The Domain Lead spawns an Individual Contributor.", label: "Solution" });

  TaskLane.escalate({ given: "board", caller: { who: "DL" }, kind: "hire", text: "a tester, Sonnet xhigh" });
  assert.equal(stateOf(path), "blocked");

  const decided = TaskLane.decide({ given: "board", caller: { who: "YOU" }, answer: "1", thread: "1" });
  assert.equal(decided.text, "Sonnet");
  assert.equal(stateOf(path), "running");
  assert.throws(() => TaskLane.decide({ given: "board", caller: { who: "YOU" }, answer: "1", thread: "1" }), /settled/);

  const hire = TaskLane.decide({ given: "board", caller: { who: "YOU" }, answer: "2" });
  assert.equal(hire.text, "Refused: a tester, Sonnet xhigh");
  assert.deepEqual(
    TaskHistory.read("board").map((entry) => [entry.kind, "move" in entry ? entry.move?.now : undefined]),
    [
      ["ask", "blocked"],
      ["ask", undefined],
      ["decide", "running"],
      ["decide", undefined],
    ],
  );
});

test("a judge with --settle unblocks the task as the Domain Lead's decision, and a decide on it is refused", () => {
  const path = task("verdict", "running");
  const pl = { who: "DL" as const, from: "[Cela] DL board plan" };
  const asked = { given: "verdict", caller: lead, kind: "escalation" as const, options: ["No line", "Queued"] };
  TaskLane.escalate({ ...asked, text: "How does the earlier exchange draw?" });
  assert.throws(() => TaskLane.judge({ given: "verdict", caller: pl, verdict: " " }), /verdict in quotes/);
  assert.equal(
    TaskLane.judge({ given: "verdict", caller: pl, verdict: "Transcripts settle it", pick: 1 }).decided,
    undefined,
  );
  assert.equal(stateOf(path), "blocked");

  const standing = TaskLane.judge({ given: "verdict", caller: lead, verdict: "", settle: true }).decided;
  assert.deepEqual(
    [standing?.text, standing?.ask.decision?.who, standing?.ask.decision?.from],
    ["No line", "DL", pl.from],
  );
  assert.equal(stateOf(path), "running");
  assert.throws(
    () => TaskLane.decide({ given: "verdict", caller: { who: "YOU" }, answer: "2", thread: "1" }),
    /#1 is settled already by the Domain Lead/,
  );

  TaskLane.escalate({ ...asked, text: "And the answer?" });
  const once = TaskLane.judge({ given: "verdict", caller: pl, verdict: "Once, on the last", settle: true }).decided;
  assert.deepEqual([once?.text, once?.ask.verdict?.from], ["Once, on the last", pl.from]);
  assert.equal(stateOf(path), "running");

  const lines = TaskHistory.read("verdict").map((entry) => HistoryLines.of(entry));
  assert.deepEqual(
    lines.map(({ lead: said, chips }) => [said, chips]),
    [
      ["Escalated: ", ["running to blocked", "notified you"]],
      ["Judged it: ", ["picked option 1"]],
      ["Settled it: ", ["picked option 1", "settled", "blocked to running"]],
      ["Escalated: ", ["running to blocked", "notified you"]],
      ["Settled it: ", ["settled", "blocked to running"]],
    ],
  );
  assert.equal(
    lines.some((one) => one.isDecision),
    false,
  );
});

test("a decide typed at an Individual Contributor's prompt is the user's, in the history and on the thread", () => {
  task("desk", "running");
  TaskLane.escalate({
    given: "desk",
    caller: lead,
    kind: "escalation",
    text: "Where does the icon go?",
    options: ["In"],
  });
  const decided = TaskLane.decide({ given: "desk", caller: lead, answer: "1" });
  assert.equal(decided.ask.decision?.who, "YOU");
  const [entry] = TaskHistory.read("desk").filter((one) => one.kind === "decide");
  assert.ok(entry && HistoryLines.of(entry).isDecision);
  assert.equal(entry.from, lead.from);
});

test("a lead asking for archived files the workstream finished, only the user archives it, and a lead never undoes it", async (context) => {
  const path = task("check", "running");
  TaskLane.state({ given: "check", caller: lead, state: "archived" });
  assert.equal(stateOf(path), "finished");
  TaskLane.state({ given: "check", caller: { who: "DL" }, state: "archived" });
  assert.equal(stateOf(path), "finished");
  const said = context.mock.method(console, "log", () => undefined);
  assert.equal(await TaskCommand.run(["check", "done"], "http://localhost:0"), 0);
  assert.deepEqual(said.mock.calls.at(-1)?.arguments, ["check is archived"]);
  assert.equal(stateOf(path), "archived");
  TaskLane.state({ given: "check", caller: lead, state: "archived" });
  assert.equal(stateOf(path), "archived");
  assert.deepEqual(
    TaskHistory.read("check")
      .map((entry) => HistoryLines.of(entry))
      .map(({ text, chips, isDecision }) => [text, chips, isDecision]),
    [
      ["Finished it, and it waits on your mark.", ["running to finished"], false],
      ["You archived it.", ["decision", "finished to archived"], true],
    ],
  );
  context.mock.method(console, "error", () => undefined);
  assert.equal(await TaskCommand.run(["check", "state", "done"], "http://localhost:0"), 2);
});

test("a new task is an unassigned .md with the four parts, and Undo after a drop puts it back in the inbox", () => {
  const made = TaskLane.create({ title: "Hook that blocks committing settings.local.json", caller: lead });
  assert.equal(made.slug, "hook-that-blocks-committing-settings");
  const again = TaskLane.create({ title: "Hook that blocks committing settings.local.json", caller: lead });
  assert.equal(again.slug, `${made.slug}-2`);
  const text = readFileSync(made.path, "utf8");
  assert.deepEqual(Stamp.task(Stamp.fields(text)), { state: "unassigned" });
  assert.match(text, /^## Problem\n\n## Pain point\n\n## Solution\n\n## Impact\n$/m);

  assert.equal(TaskLane.assign({ given: made.slug, caller: { who: "YOU" }, project: "Cela" }).task.state, "assigned");
  TaskLane.state({ given: made.slug, caller: { who: "YOU" }, state: "unassigned" });
  assert.equal(Stamp.fields(readFileSync(made.path, "utf8")).project, undefined);
});

test("sidecar task new writes an unassigned task through the lane and prints only its slug", async (context) => {
  const said = context.mock.method(console, "log", () => undefined);
  assert.equal(await TaskCommand.run(["new", "Route the Desk inbox"], "http://localhost:0"), 0);
  assert.deepEqual(
    said.mock.calls.map((call) => call.arguments),
    [["route-the-desk-inbox"]],
  );
  assert.equal(stateOf(join(artifacts, "route-the-desk-inbox.md")), "unassigned");
  context.mock.method(console, "error", () => undefined);
  assert.equal(await TaskCommand.run(["new"], "http://localhost:0"), 2);
});

test("waiting needs a reason, a task on no project cannot run, and an Individual Contributor's turn or a message sent from the task joins its history", () => {
  task("invoice", "running");
  assert.throws(() => TaskLane.state({ given: "invoice", caller: lead, state: "waiting" }), /--reason/);
  TaskLane.state({ given: "invoice", caller: lead, state: "waiting", reason: "they confirm receipt", on: "Globex" });
  TaskLane.state({ given: "invoice", caller: lead, state: "unassigned" });
  assert.throws(() => TaskLane.state({ given: "invoice", caller: lead, state: "running" }), /no project/);

  assert.deepEqual(
    TaskLane.heard({
      caller: { who: "IC", from: "[Solo] IC invoice follow-up" },
      kind: "turn",
      text: "Sent it.",
    }).map((one) => one.slug),
    ["invoice"],
  );
  assert.deepEqual(TaskLane.heard({ caller: { who: "YOU", from: "[solo] invoice" }, kind: "turn", text: "x" }), []);
  const toAssistant = { caller: { who: "YOU" as const, from: "[meta] EA daily triage" }, kind: "message" as const };
  assert.deepEqual(TaskLane.heard({ ...toAssistant, text: "Where does it stand?" }), []);
  assert.deepEqual(
    TaskLane.heard({ ...toAssistant, text: "Where does it stand?", slug: "invoice" }).map((one) => one.slug),
    ["invoice"],
  );
  assert.deepEqual(
    TaskHistory.read("invoice").map((entry) => (entry.kind === "message" ? `message to ${entry.to}` : entry.kind)),
    ["state", "state", "turn", "message to [meta] EA daily triage"],
  );
});

test("a rename rewrites the stamp title and the heading, keeps the slug, and lands in the history", async (context) => {
  const path = task("menu", "running");
  context.mock.method(console, "log", () => undefined);
  assert.equal(await TaskCommand.run(["menu", "rename", "Right-click", "menu"], "http://localhost:0"), 0);
  const text = readFileSync(path, "utf8");
  assert.equal(Stamp.fields(text).title, "Right-click menu");
  assert.match(text, /\n# Right-click menu\n/);
  assert.equal(TaskLane.read({ given: "menu", caller: lead }).file.slug, "menu");
  const [renamed] = TaskHistory.read("menu");
  assert.equal(renamed && HistoryLines.of(renamed).text, "Renamed it Right-click menu, from Board.");
  assert.throws(() => TaskLane.rename({ given: "menu", caller: lead, title: "  " }), /new title/);
});

test("a description is one line in the stamp, keeps through other writes, clears, and each change is one history line", async (context) => {
  const path = task("line", "running");
  const said = context.mock.method(console, "log", () => undefined);
  const line = "The org tree: who shows where, in what order, with what mark";
  const cli = (...args: string[]): Promise<number> => TaskCommand.run(["line", ...args], "http://localhost:0");

  assert.equal(await cli("describe", line), 0);
  assert.match(readFileSync(path, "utf8"), new RegExp(`title: {3}Board\\ndescription: ${line}\\nupdated: `));
  assert.equal(TaskLane.read({ given: "line", caller: lead }).file.description, line);

  TaskLane.state({ given: "line", caller: lead, state: "waiting", reason: "a third party" });
  TaskLane.rename({ given: "line", caller: lead, title: "Org" });
  assert.equal(Stamp.fields(readFileSync(path, "utf8")).description, line);

  assert.equal(await cli("describe", line), 0);
  assert.equal(await cli("describe", "--clear"), 0);
  assert.equal(Stamp.fields(readFileSync(path, "utf8")).description, undefined);
  assert.doesNotMatch(readFileSync(path, "utf8"), /description/);
  assert.deepEqual(
    TaskHistory.read("line")
      .filter((one) => one.kind === "describe")
      .map((one) => `${HistoryLines.of(one).lead}${HistoryLines.of(one).text}`),
    [`Described it: ${line}`, "Cleared its description."],
  );

  said.mock.resetCalls();
  context.mock.method(console, "error", () => undefined);
  assert.equal(await cli("describe"), 2);
  for (const bad of ["two\nlines", "ends --> the comment", "x".repeat(141)])
    assert.throws(() => TaskLane.describe({ given: "line", caller: lead, description: bad }), /description/);
  assert.equal(Stamp.fields(readFileSync(path, "utf8")).description, undefined);
});

test("task new takes a description, and the writer leaves a block in Mode's layout unchurned but for what it was told", async (context) => {
  const said = context.mock.method(console, "log", () => undefined);
  const made = ["new", "Described from birth", "--description", "One line from the start"];
  assert.equal(await TaskCommand.run(made, "http://localhost:0"), 0);
  const slug = String(said.mock.calls[0]?.arguments[0]);
  assert.equal(TaskLane.read({ given: slug, caller: lead }).file.description, "One line from the start");
  assert.equal(TaskHistory.read(slug).filter((one) => one.kind === "describe").length, 1);

  const fromMode = [
    "<!-- artifact",
    "slug:    org",
    "title:   Org",
    "description: The org tree: who shows where",
    "target:  s",
    "updated: 2026-11-02",
    "project: cela",
    "state:   running",
    "-->",
    "# Org",
  ].join("\n");
  assert.equal(Stamp.write(fromMode, {}), fromMode);
  assert.equal(Stamp.write(fromMode, { state: "waiting" }), fromMode.replace("state:   running", "state:   waiting"));
});

test("done refuses on a permanent workstream and says why, files a temporary one, and each kind change is one history line", async (context) => {
  const path = task("org", "running");
  const said = context.mock.method(console, "log", () => undefined);
  const told = context.mock.method(console, "error", () => undefined);
  const cli = (...args: string[]): Promise<number> => TaskCommand.run(["org", ...args], "http://localhost:0");

  assert.equal(await cli("kind", "permanent"), 0);
  assert.equal(Stamp.fields(readFileSync(path, "utf8")).kind, "permanent");
  assert.equal(TaskLane.read({ given: "org", caller: lead }).file.task.kind, "permanent");

  assert.equal(await cli("done"), 2);
  assert.match(String(told.mock.calls[0]?.arguments[0]), /org is permanent, so it never closes/);
  assert.equal(stateOf(path), "running");
  for (const state of ["finished", "archived"] as const)
    assert.throws(() => TaskLane.state({ given: "org", caller: { who: "YOU" }, state }), /never closes/);
  assert.equal(stateOf(path), "running");

  TaskLane.state({ given: "org", caller: lead, state: "waiting", reason: "a third party" });
  assert.equal(Stamp.fields(readFileSync(path, "utf8")).kind, "permanent");
  TaskLane.state({ given: "org", caller: lead, state: "running" });

  assert.equal(await cli("kind", "permanent"), 0);
  assert.equal(await cli("kind", "temporary"), 0);
  assert.equal(Stamp.fields(readFileSync(path, "utf8")).kind, undefined);
  assert.deepEqual(
    TaskHistory.read("org")
      .filter((one) => one.kind === "kind")
      .map((one) => HistoryLines.of(one).text),
    ["Made it permanent.", "Made it temporary."],
  );

  assert.equal(await cli("done"), 0);
  assert.equal(stateOf(path), "archived");
  assert.equal(await cli("kind", "forever"), 2);

  said.mock.resetCalls();
  assert.equal(await TaskCommand.run(["new", "Standing lane", "--permanent"], "http://localhost:0"), 0);
  const slug = String(said.mock.calls[0]?.arguments[0]);
  assert.equal(TaskLane.read({ given: slug, caller: lead }).file.task.kind, "permanent");
  assert.deepEqual(TaskHistory.read(slug).filter((one) => one.kind === "kind").length, 1);
});

test("a remove in any state trashes the task with one history entry, and only its live Individual Contributors are stopped", async () => {
  task("loop", "running");
  assert.deepEqual(await TaskLane.remove({ given: "loop", caller: { who: "YOU" } }), { stopped: [] });
  assert.equal(existsSync(join(artifacts, "loop.md")), false);
  assert.equal(existsSync(join(home, "sidecar", "trash", "loop.md")), true);
  assert.equal(TaskTrash.restore("loop"), true);
  assert.deepEqual(
    TaskHistory.read("loop").map((entry) => HistoryLines.of(entry).text),
    ["Removed it."],
  );
  const session = (key: string, name: string, presence: "online" | "offline" = "online") => ({
    key,
    id: key,
    name,
    cwd: "/tmp",
    presence,
    artifacts: [],
  });
  assert.deepEqual(
    TaskLane.leadsOf(
      [
        session("aaaa0001", "[Cela] IC loop build"),
        session("aaaa0002", "[Cela] DL loop plan"),
        session("aaaa0003", "[Cela] IC loop-two build"),
        { ...session("aaaa0004", "[Cela] IC loop old", "offline"), archived: true },
      ],
      "loop",
    ).map((one) => one.key),
    ["aaaa0001"],
  );
});

test("an option among several keeps its commas, one-word options split, and one value with a comma and a space is refused", async (context) => {
  context.mock.method(TaskNotice, "raise", async () => "page");
  context.mock.method(console, "log", () => undefined);
  const said = context.mock.method(console, "error", () => undefined);
  task("spike", "running");
  const optionsOf = async (...given: string[]): Promise<string[] | undefined> => {
    const args = given.flatMap((one) => ["--options", one]);
    await TaskCommand.run(["spike", "escalate", "Which theme?", ...args], "http://localhost:0");
    return TaskLane.read({ given: "spike", caller: lead }).asks.at(-1)?.ask.options;
  };
  assert.deepEqual(await optionsOf("Keep the light theme, unreadable in light", "Drop it"), [
    "Keep the light theme, unreadable in light",
    "Drop it",
  ]);
  assert.deepEqual(await optionsOf("Sonnet,Opus,Haiku"), ["Sonnet", "Opus", "Haiku"]);
  const asked = TaskLane.read({ given: "spike", caller: lead }).asks.length;
  for (const given of ["Ship it, Hold it, Drop it", "Sonnet, Opus"]) {
    const code = await TaskCommand.run(["spike", "escalate", "Which one?", "--options", given], "http://localhost:0");
    assert.equal(code, 2);
    assert.match(String(said.mock.calls.at(-1)?.arguments[0]), /one --options per option/);
  }
  assert.equal(TaskLane.read({ given: "spike", caller: lead }).asks.length, asked);
});
