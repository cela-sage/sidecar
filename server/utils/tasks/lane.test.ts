import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Stamp } from "../../../lib/sidecar/stamp.ts";
import { Threads } from "../../../lib/sidecar/threads.ts";
import { HistoryLines } from "../../../shared/utils/history.ts";
import { TaskHistory } from "./history.ts";
import { TaskLane } from "./lane.ts";
import { TaskTrash } from "./trash.ts";

const home = mkdtempSync(join(tmpdir(), "lane-"));
process.env.CLAUDE_CONFIG_DIR = home;
process.env.CLAUDE_BIN = join(home, "no-such-claude");
const artifacts = join(home, "sidecar", "artifacts");
mkdirSync(artifacts, { recursive: true });
writeFileSync(
  join(home, "sidecar", "config.json"),
  JSON.stringify({ projects: [{ key: "cela", name: "Cela", token: "Cela", folder: home }] }),
);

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

test("only the user decides, and their own conversation's decide is their in the history and on the thread, under its title", () => {
  task("desk", "running");
  TaskLane.escalate({
    given: "desk",
    caller: lead,
    kind: "escalation",
    text: "Where does the icon go?",
    options: ["In"],
  });
  assert.throws(() => TaskLane.decide({ given: "desk", caller: lead, answer: "1" }), /only the user decides/);
  const own = { who: "YOU" as const, from: "[Cela] the desk" };
  const decided = TaskLane.decide({ given: "desk", caller: own, answer: "1" });
  assert.equal(decided.ask.decision?.who, "YOU");
  const [entry] = TaskHistory.read("desk").filter((one) => one.kind === "decide");
  assert.ok(entry && HistoryLines.of(entry).isDecision);
  assert.equal(entry.from, own.from);
});

test("an agent files what the user told it as their decision, under its own name on their word, and it settles the thread once", () => {
  const path = task("told", "running");
  TaskLane.escalate({ given: "told", caller: lead, kind: "escalation", text: "Which icon?", options: ["In", "Out"] });
  const decided = TaskLane.decide({ given: "told", caller: lead, answer: "2", recordedBy: "Sol" });
  assert.equal(decided.text, "Out");
  assert.equal(stateOf(path), "running");
  assert.deepEqual([decided.ask.decision?.who, decided.ask.decision?.recordedBy], ["IC", "Sol"]);
  assert.equal(Threads.read(path).threads[0]?.ask?.decision?.recordedBy, "Sol");

  const [entry] = TaskHistory.read("told").filter((one) => one.kind === "decide");
  assert.ok(entry);
  assert.deepEqual(HistoryLines.of(entry), {
    lead: "Sol, on your word: ",
    text: "Out",
    chips: ["decision", "blocked to running"],
    isDecision: true,
  });
  assert.equal(entry.who, "IC");
  assert.throws(
    () => TaskLane.decide({ given: "told", caller: lead, answer: "1", thread: "1", recordedBy: "Sol" }),
    /settled already on the user's word/,
  );
});

test("an agent without the user's words is refused, and the refusal names the way to record them", () => {
  task("untold", "running");
  TaskLane.escalate({ given: "untold", caller: lead, kind: "escalation", text: "Which icon?", options: ["In"] });
  assert.throws(() => TaskLane.decide({ given: "untold", caller: lead, answer: "1" }), /decide --told/);
  assert.throws(
    () => TaskLane.decide({ given: "untold", caller: lead, answer: " ", recordedBy: "Sol" }),
    /decide needs an option's number or your own words/,
  );
});

test("a lead asking for archived files the workstream finished, only the user archives it, and a lead never undoes it", () => {
  const path = task("check", "running");
  TaskLane.state({ given: "check", caller: lead, state: "archived" });
  assert.equal(stateOf(path), "finished");
  TaskLane.state({ given: "check", caller: { who: "DL" }, state: "archived" });
  assert.equal(stateOf(path), "finished");
  TaskLane.state({ given: "check", caller: { who: "YOU" }, state: "archived" });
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
  assert.throws(() => TaskLane.state({ given: "check", caller: lead, state: "running" }), /the user's mark/);
  TaskLane.escalate({ given: "check", caller: lead, kind: "escalation", text: "Can it wait?" });
  assert.equal(stateOf(path), "archived");
  TaskLane.state({ given: "check", caller: { who: "YOU" }, state: "running" });
  assert.equal(stateOf(path), "running");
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

test("waiting needs a reason, a task on no project cannot run, and an Individual Contributor's turn or a message sent from the task joins its history", () => {
  task("invoice", "running");
  assert.throws(() => TaskLane.state({ given: "invoice", caller: lead, state: "waiting" }), /--reason/);
  TaskLane.state({ given: "invoice", caller: lead, state: "waiting", reason: "they confirm receipt", on: "the accountant" });
  TaskLane.state({ given: "invoice", caller: lead, state: "unassigned" });
  assert.throws(() => TaskLane.state({ given: "invoice", caller: lead, state: "running" }), /no project/);

  assert.deepEqual(
    TaskLane.heard({
      caller: { who: "IC", from: "[Me] IC invoice follow-up" },
      kind: "turn",
      text: "Sent it.",
    }).map((one) => one.slug),
    ["invoice"],
  );
  assert.deepEqual(TaskLane.heard({ caller: { who: "YOU", from: "[me] invoice" }, kind: "turn", text: "x" }), []);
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

test("a rename rewrites the stamp title and the heading, keeps the slug, and lands in the history", () => {
  const path = task("menu", "running");
  TaskLane.rename({ given: "menu", caller: { who: "YOU" }, title: "Right-click menu" });
  const text = readFileSync(path, "utf8");
  assert.equal(Stamp.fields(text).title, "Right-click menu");
  assert.match(text, /\n# Right-click menu\n/);
  assert.equal(TaskLane.read({ given: "menu", caller: lead }).file.slug, "menu");
  const [renamed] = TaskHistory.read("menu");
  assert.equal(renamed && HistoryLines.of(renamed).text, "Renamed it Right-click menu, from Board.");
  assert.throws(() => TaskLane.rename({ given: "menu", caller: lead, title: "  " }), /new title/);
});

test("a description is one line in the stamp, keeps through other writes, clears, and each change is one history line", () => {
  const path = task("line", "running");
  const line = "The org tree: who shows where, in what order, with what mark";
  const describe = (description: string): void =>
    void TaskLane.describe({ given: "line", caller: { who: "YOU" }, description });

  describe(line);
  assert.match(readFileSync(path, "utf8"), new RegExp(`title: {3}Board\\ndescription: ${line}\\nupdated: `));
  assert.equal(TaskLane.read({ given: "line", caller: lead }).file.description, line);

  TaskLane.state({ given: "line", caller: lead, state: "waiting", reason: "a third party" });
  TaskLane.rename({ given: "line", caller: lead, title: "Org" });
  assert.equal(Stamp.fields(readFileSync(path, "utf8")).description, line);

  describe(line);
  describe("");
  assert.equal(Stamp.fields(readFileSync(path, "utf8")).description, undefined);
  assert.doesNotMatch(readFileSync(path, "utf8"), /description/);
  assert.deepEqual(
    TaskHistory.read("line")
      .filter((one) => one.kind === "describe")
      .map((one) => `${HistoryLines.of(one).lead}${HistoryLines.of(one).text}`),
    [`Described it: ${line}`, "Cleared its description."],
  );

  for (const bad of ["two\nlines", "ends --> the comment", "x".repeat(141)])
    assert.throws(() => TaskLane.describe({ given: "line", caller: lead, description: bad }), /description/);
  assert.equal(Stamp.fields(readFileSync(path, "utf8")).description, undefined);
});

test("task new takes a description, and the writer leaves a block in Mode's layout unchurned but for what it was told", () => {
  const { slug } = TaskLane.create({
    title: "Described from birth",
    description: "One line from the start",
    caller: { who: "YOU" },
  });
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

test("done refuses on a permanent workstream and says why, files a temporary one, and each kind change is one history line", () => {
  const path = task("org", "running");
  const owner = { who: "YOU" as const };
  const setKind = (kind: "permanent" | "temporary"): void =>
    void TaskLane.setKind({ given: "org", caller: owner, kind });

  setKind("permanent");
  assert.equal(Stamp.fields(readFileSync(path, "utf8")).kind, "permanent");
  assert.equal(TaskLane.read({ given: "org", caller: lead }).file.task.kind, "permanent");

  assert.throws(
    () => TaskLane.state({ given: "org", caller: lead, state: "archived" }),
    /org is permanent, so it never closes/,
  );
  assert.equal(stateOf(path), "running");
  for (const state of ["finished", "archived"] as const)
    assert.throws(() => TaskLane.state({ given: "org", caller: { who: "YOU" }, state }), /never closes/);
  assert.equal(stateOf(path), "running");

  TaskLane.state({ given: "org", caller: lead, state: "waiting", reason: "a third party" });
  assert.equal(Stamp.fields(readFileSync(path, "utf8")).kind, "permanent");
  TaskLane.state({ given: "org", caller: lead, state: "running" });

  setKind("permanent");
  setKind("temporary");
  assert.equal(Stamp.fields(readFileSync(path, "utf8")).kind, undefined);
  assert.deepEqual(
    TaskHistory.read("org")
      .filter((one) => one.kind === "kind")
      .map((one) => HistoryLines.of(one).text),
    ["Made it permanent.", "Made it temporary."],
  );

  TaskLane.state({ given: "org", caller: owner, state: "archived" });
  assert.equal(stateOf(path), "archived");

  const { slug } = TaskLane.create({ title: "Standing lane", kind: "permanent", caller: owner });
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
