import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { Report, until } from "../support/browser/page.ts";
import type { CliContext, CliRig, Said } from "./cli.ts";

const { check } = Report;

interface Line {
  kind: string;
  who: string;
  from?: string;
  text?: string;
  recordedBy?: string;
  move?: { was: string; now: string };
}

interface Made {
  state?: string;
  project?: string;
  kind?: string;
}

const run = async (context: CliContext, rig: CliRig): Promise<void> => {
  const { server, slug: SLUG, scenario, api, clear, stop, running, latest, idOf, launch, begin, transcriptOf, quietMs } = context;
  const { cli, noServerCode, watched, oldBuild } = rig;
  const pathOf = (slug: string): string => join(server.home, "artifacts", `${slug}.md`);

  const make = (slug: string, { state = "running", project = "cela", kind }: Made = {}): string => {
    const lines = [
      `slug:    ${slug}`,
      `title:   Lane ${slug}`,
      ...(kind ? [`kind:    ${kind}`] : []),
      "updated: 2026-11-04",
      ...(project ? [`project: ${project}`] : []),
      `state:   ${state}`,
    ];
    writeFileSync(pathOf(slug), `<!-- artifact\n${lines.join("\n")}\n-->\n# Lane ${slug}\n`);
    return slug;
  };

  const stateOf = (slug: string): string | undefined => /^state:\s+(\S+)/m.exec(readFileSync(pathOf(slug), "utf8"))?.[1];

  const history = (slug: string): Line[] => {
    const file = join(server.config, "sidecar", "history", `${slug}.jsonl`);
    if (!existsSync(file)) return [];
    return readFileSync(file, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Line);
  };

  const whoDid = (slug: string, kind: string): string => JSON.stringify(history(slug).filter((one) => one.kind === kind).map(({ who, from }) => ({ who, from })));

  const isAgent = (slug: string, kind: string, title: string): boolean => {
    const lines = history(slug).filter((one) => one.kind === kind);
    return !!lines.length && lines.every((one) => one.who === "IC" && one.from === title);
  };

  const refused = (said: Said, words: string): boolean => said.code === 2 && said.err === `${words}\n`;

  await scenario("the lane: an agent's done, state, escalate, decide and turn right after a clear, before the server followed it", "lane-rejoin", async (one) => {
    const name = "lane rejoin";
    const tag = one.first;
    const [doneTask, stateTask, askTask, decideTask] = ["done", "state", "ask", "decide"].map((word) => make(`lane-${tag}-${word}`)) as [string, string, string, string];
    await cli({ session: idOf(one.first), slug: decideTask, args: ["escalate", "Which one?", "--options", "first", "--options", "second"] });
    const clearing = clear(one.first);
    check(`${name}: its process took a new id`, await until(async () => running().some(({ key }) => key !== one.first), 20_000), JSON.stringify(running()));
    const id = running()[0]?.id ?? "";
    const [done, state, asked, decided, turn] = await Promise.all([
      cli({ session: id, slug: doneTask, args: ["done"] }),
      cli({ session: id, slug: stateTask, args: ["state", "waiting", "--reason", "held up"] }),
      cli({ session: id, slug: askTask, args: ["escalate", "May I?"] }),
      cli({ session: id, slug: decideTask, args: ["decide", "1"] }),
      cli({ session: id, slug: "--heard", args: ["turn"], input: "a turn straight after the clear" }),
    ]);
    await clearing;
    await sleep(quietMs);
    check(`${name}: a done files it finished and leaves the mark to the user`, stateOf(doneTask) === "finished" && done.out === `${doneTask} is finished, and waits on the user's mark\n`, `${stateOf(doneTask)} ${done.out}${done.err}`);
    check(`${name}: and the history says the agent asked`, isAgent(doneTask, "state", one.title), whoDid(doneTask, "state"));
    check(`${name}: a state lands as the agent`, state.code === 0 && isAgent(stateTask, "state", one.title), whoDid(stateTask, "state"));
    check(`${name}: an escalation lands as the agent, so its answer can find it`, asked.code === 0 && isAgent(askTask, "ask", one.title) && readFileSync(pathOf(askTask), "utf8").includes(one.title), whoDid(askTask, "ask"));
    check(`${name}: a decide is refused and settles nothing`, decided.code === 2 && !history(decideTask).some((line) => line.kind === "decide"), `${decided.code} ${decided.out}${decided.err} ${whoDid(decideTask, "decide")}`);
    check(`${name}: a turn lands under the agent`, turn.code === 0 && history(SLUG).some((line) => line.kind === "turn" && line.who === "IC" && line.from === one.title && line.text === "a turn straight after the clear"), `${turn.code} ${turn.out}${turn.err}`);
    noServerCode(name);
  });

  await scenario("the lane: who each caller is, and what only the user may do", "lane-who", async (one) => {
    const name = "lane who";
    const tag = one.first;
    const asAgent = idOf(one.first);
    const stranger = "ffffffff-0000-4000-8000-000000000000";
    const unknownWords = "the sidecar knows no conversation ffffffff, so it did nothing rather than act as the user";
    const decideWords =
      'only the user decides, so this stays open. If they told you their answer, record their words with decide --told "<their words>". A Domain Lead settles what is within its reach with judge --settle';
    const fresh = (word: string): string => make(`lane-${tag}-${word}`);

    const byAgent = fresh("by-agent");
    await cli({ session: asAgent, slug: byAgent, args: ["done"] });
    check(`${name}: an agent's done files it finished`, stateOf(byAgent) === "finished" && isAgent(byAgent, "state", one.title), `${stateOf(byAgent)} ${whoDid(byAgent, "state")}`);

    const byTerminal = fresh("by-terminal");
    await cli({ slug: byTerminal, args: ["done"] });
    check(`${name}: a done at the user's own terminal is their mark`, stateOf(byTerminal) === "archived" && history(byTerminal).at(-1)?.who === "YOU", `${stateOf(byTerminal)} ${whoDid(byTerminal, "state")}`);

    const plain = await launch(`lifecycle plain ${tag}`);
    const byPlain = fresh("by-plain");
    await cli({ session: idOf(plain), slug: byPlain, args: ["done"] });
    check(`${name}: a done from his own conversation is his mark`, stateOf(byPlain) === "archived", stateOf(byPlain));

    const byStranger = fresh("by-stranger");
    const stray = await cli({ session: stranger, slug: byStranger, args: ["done"] });
    check(`${name}: a session nothing knows is refused`, refused(stray, unknownWords), `${stray.code} ${stray.out}${stray.err}`);
    check(`${name}: and archives nothing`, stateOf(byStranger) === "running" && !history(byStranger).length, stateOf(byStranger));

    const toDecide = fresh("to-decide");
    await cli({ session: asAgent, slug: toDecide, args: ["escalate", "Which one?", "--options", "first", "--options", "second"] });
    const agentDecides = await cli({ session: asAgent, slug: toDecide, args: ["decide", "1"] });
    check(`${name}: an agent cannot decide`, refused(agentDecides, decideWords), `${agentDecides.code} ${agentDecides.out}${agentDecides.err}`);
    const assistant = await launch(`[meta] EA lifecycle ${tag}`);
    const assistantDecides = await cli({ session: idOf(assistant), slug: toDecide, args: ["decide", "1"] });
    check(`${name}: nor can the Assistant`, refused(assistantDecides, decideWords), `${assistantDecides.code} ${assistantDecides.out}${assistantDecides.err}`);
    const strangerDecides = await cli({ session: stranger, slug: toDecide, args: ["decide", "1"] });
    check(`${name}: nor a session nothing knows`, refused(strangerDecides, unknownWords), `${strangerDecides.code} ${strangerDecides.out}${strangerDecides.err}`);
    check(`${name}: so it is still open and blocked`, stateOf(toDecide) === "blocked" && !history(toDecide).some((line) => line.kind === "decide"), `${stateOf(toDecide)} ${whoDid(toDecide, "decide")}`);
    const terminalDecides = await cli({ slug: toDecide, args: ["decide", "1", "--thread", "1"] });
    check(`${name}: the user's terminal can`, terminalDecides.code === 0 && terminalDecides.out.startsWith("settled: first\n") && history(toDecide).at(-1)?.who === "YOU", `${terminalDecides.out}${terminalDecides.err}`);
    const toDecideTwo = fresh("to-decide-two");
    await cli({ session: asAgent, slug: toDecideTwo, args: ["escalate", "Which one?", "--options", "first", "--options", "second"] });
    const plainDecides = await cli({ session: idOf(plain), slug: toDecideTwo, args: ["decide", "2"] });
    check(`${name}: and so can his own conversation`, plainDecides.code === 0 && plainDecides.out.startsWith("settled: second\n"), `${plainDecides.out}${plainDecides.err}`);

    const toDecideThree = fresh("to-decide-three");
    await cli({ session: asAgent, slug: toDecideThree, args: ["escalate", "Which one?", "--options", "first", "--options", "second"] });
    const typedDecides = await cli({ session: asAgent, slug: toDecideThree, args: ["decide", "1"], isTyped: true });
    check(`${name}: and so can /sidecar typed at the agent's own prompt`, typedDecides.code === 0 && history(toDecideThree).at(-1)?.who === "YOU", `${typedDecides.out}${typedDecides.err}`);

    const toDecideFour = fresh("to-decide-four");
    await cli({ session: asAgent, slug: toDecideFour, args: ["escalate", "Which one?", "--options", "first", "--options", "second"] });
    const ownTold = await cli({ session: idOf(plain), slug: toDecideFour, args: ["decide", "--told", "second"] });
    check(`${name}: their own conversation is refused --told, since it is them`, refused(ownTold, "you are the user, so decide without --told") && stateOf(toDecideFour) === "blocked", `${ownTold.code} ${ownTold.out}${ownTold.err}`);
    const told = await cli({ session: asAgent, slug: toDecideFour, args: ["decide", "--told", "2"] });
    const toldEntry = history(toDecideFour).findLast((line) => line.kind === "decide");
    check(
      `${name}: an agent files what the user told it, under its own name and on their word`,
      told.code === 0 && told.out.startsWith("settled on the user's word: second\n") && toldEntry?.who === "IC" && toldEntry.from === one.title && !!toldEntry.recordedBy && stateOf(toDecideFour) === "running",
      `${told.out}${told.err} ${JSON.stringify(toldEntry)}`,
    );

    const marked = make(`lane-${tag}-marked`, { state: "archived" });
    const reopened = await cli({ session: asAgent, slug: marked, args: ["state", "running"] });
    check(`${name}: an agent cannot move an archived workstream back`, refused(reopened, `${marked} is archived, which is the user's mark, so only they move it back`) && stateOf(marked) === "archived", `${reopened.code} ${reopened.out}${reopened.err} ${stateOf(marked)}`);
    const reopenedByUser = await cli({ slug: marked, args: ["state", "running"] });
    check(`${name}: the user can`, reopenedByUser.code === 0 && stateOf(marked) === "running", `${reopenedByUser.out}${reopenedByUser.err}`);

    await stop(plain);
    await stop(assistant);
    await until(async () => running().length === 1, 20_000);
    const moved = await clear(one.first);
    await sleep(quietMs);
    const byOldKey = fresh("by-old-key");
    await cli({ session: asAgent, slug: byOldKey, args: ["done"] });
    check(`${name}: a shell on a key a clear left files it finished`, stateOf(byOldKey) === "finished" && moved.ok, `${stateOf(byOldKey)} ${whoDid(byOldKey, "state")}`);
    const live = latest(one.first);
    await stop(live);
    await until(async () => !running().length, 20_000);
    const byLeftover = fresh("by-leftover");
    await cli({ session: idOf(live), slug: byLeftover, args: ["done"] });
    check(`${name}: a leftover of a stopped agent files it finished`, stateOf(byLeftover) === "finished", `${stateOf(byLeftover)} ${whoDid(byLeftover, "state")}`);

    const held = fresh("page-only");
    const routes: [string, string, object | undefined][] = [
      ["POST", `/api/tasks/${held}/decide`, { thread: "1", option: 1 }],
      ["PATCH", `/api/tasks/${held}`, { state: "archived" }],
      ["PUT", `/api/tasks/${held}/description`, { description: "from nowhere" }],
      ["POST", "/api/tasks", { title: `From nowhere ${tag}` }],
      ["POST", `/api/tasks/${held}/kill`, {}],
      ["POST", `/api/tasks/${held}/resume`, { keys: [] }],
      ["DELETE", `/api/tasks/${held}`, undefined],
    ];
    for (const [method, path, body] of routes) {
      const answer = await fetch(`${server.loopback}${path}`, { method, headers: { "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
      check(`${name}: ${method} ${path.replace(held, "<slug>")} with no Origin is refused, since it writes as the user`, answer.status === 403, String(answer.status));
    }
    check(`${name}: and none of them changed it`, existsSync(pathOf(held)) && stateOf(held) === "running", stateOf(held));
    const fromPage = await api<{ state?: string }>(`/api/tasks/${held}`, { method: "PATCH", body: JSON.stringify({ state: "archived" }) });
    check(`${name}: the page's own archive is his mark`, fromPage.body.state === "archived" && history(held).at(-1)?.who === "YOU", JSON.stringify(fromPage.body));
    noServerCode(name);
  });

  await scenario("the lane: a verb while the server is down, and against the old build", "lane-down", async (one) => {
    const name = "lane down";
    const tag = one.first;
    const id = idOf(one.first);
    const waits = make(`lane-${tag}-waits`);
    const during = make(`lane-${tag}-during`);
    const gone = make(`lane-${tag}-gone`);
    await server.down();
    let isBack = false;
    try {
      const moving = watched(cli({ session: id, slug: waits, args: ["state", "waiting", "--reason", "the server is down"] }));
      const reading = watched(cli({ session: id, slug: waits }));
      await sleep(4000);
      check(`${name}: a state waits for the server`, !moving.isDone());
      check(`${name}: a read waits for the server`, !reading.isDone());
      check(`${name}: nothing is written meanwhile`, stateOf(waits) === "running" && !history(waits).length, stateOf(waits));
      const old = await oldBuild();
      const gaveUp = await cli({ session: id, slug: gone, args: ["done"], waitMs: 1000 });
      check(`${name}: a 200 page from the old build is no answer`, gaveUp.code === 1 && gaveUp.err.includes("runs an older build") && stateOf(gone) === "running", `${gaveUp.code} ${gaveUp.out}${gaveUp.err}`);
      const sent = watched(cli({ session: id, slug: during, args: ["state", "waiting", "--reason", "a release"] }));
      await sleep(1500);
      const mine = old.routesCarrying(gone, during);
      check(`${name}: it asks only its own route`, mine.length > 0 && mine.every((route) => route.startsWith("POST /api/cli/lane/")), [...new Set(mine)].join(", "));
      await old.close();
      await server.up();
      isBack = true;
      const [moved, read, later] = await Promise.all([moving.promise, reading.promise, sent.promise]);
      check(`${name}: the state lands once the server answers`, moved.out === `${waits} is waiting\n` && history(waits).filter((line) => line.kind === "state").length === 1, `${moved.code} ${moved.out}${moved.err}`);
      check(`${name}: once, and as the agent`, isAgent(waits, "state", one.title), whoDid(waits, "state"));
      check(`${name}: the read answers once it is back`, read.code === 0 && read.out.startsWith(`Lane ${waits}  cela · `), `${read.code} ${read.err}`);
      check(`${name}: the one sent during the release lands too`, later.code === 0 && isAgent(during, "state", one.title), `${later.out}${later.err}`);
      noServerCode(name);
    } finally {
      if (!isBack) await server.up();
    }
  });

  await scenario("the lane: a turn while the server is down costs the turn nothing", "lane-heard", async (one) => {
    const name = "lane heard";
    const title = `[Cela] IC ${SLUG} lane-heard ${one.first}`;
    const turns = (): Line[] => history(SLUG).filter((line) => line.kind === "turn" && line.from === title);
    await server.down();
    try {
      const key = await begin(title);
      check(`${name}: the turn answers with no server`, await until(async () => transcriptOf(key).includes('"type":"assistant"'), 60_000));
      const ended = Date.now();
      const isIdle = await until(async () => running().some((row) => row.key === key && row.status === "idle"), 10_000);
      check(`${name}: and ends at once, with nothing waiting on the server`, isIdle, `${Date.now() - ended} ms`);
      await sleep(3000);
      check(`${name}: nothing is written while it is down`, !turns().length, JSON.stringify(turns()));
    } finally {
      await server.up();
    }
    check(`${name}: and the turn lands once it is back`, await until(async () => turns().length === 1, 35_000), JSON.stringify(turns()));
    noServerCode(name);
  });

  await scenario("the lane: every sentence it prints holds", "lane-words", async (one) => {
    const name = "lane words";
    const tag = one.first;
    const id = idOf(one.first);
    const words = async (label: string, call: Parameters<typeof cli>[0], expected: Partial<Said>): Promise<Said> => {
      const said = await cli(call);
      const isSame = (Object.keys(expected) as (keyof Said)[]).every((field) => said[field] === expected[field]);
      check(`${name}: ${label}`, isSame, `${said.code} ${said.out}${said.err}`);
      return said;
    };
    const slug = make(`lane-${tag}-words`);
    const bad = "nope";

    const shown = await cli({ slug });
    check(`${name}: where it stands`, shown.out === `Lane ${slug}  cela · running\n\nNo history yet.\n`, shown.out);
    await words("a state", { session: id, slug, args: ["state", "waiting", "--reason", "they confirm"] }, { out: `${slug} is waiting\n` });
    await words("a state with no reason", { session: id, slug, args: ["state", "waiting"] }, { code: 2, err: "waiting needs --reason, what the task waits for\n" });
    const badState = await cli({ slug, args: ["state", bad] });
    check(`${name}: not a state`, badState.code === 2 && badState.err.startsWith(`'${bad}' is not a task state. One of: `), badState.err);
    await words("a rename", { slug, args: ["rename", "A new title"] }, { out: `${slug} is titled A new title\n` });
    await words("a rename to nothing", { slug, args: ["rename", ""] }, { code: 2, err: 'rename needs the new title in quotes, on one line: rename "<title>"\n' });
    await words("a description", { slug, args: ["describe", "One line"] }, { out: `${slug} reads: One line\n` });
    await words("a description cleared", { slug, args: ["describe", "--clear"] }, { out: `${slug} has no description\n` });
    await words("no description", { slug, args: ["describe"] }, { code: 2, err: 'describe needs one line in quotes: describe "<line>", or describe --clear\n' });
    await words("a kind", { slug, args: ["kind", "permanent"] }, { out: `${slug} is permanent\n` });
    await words("a done on a permanent one", { session: id, slug, args: ["done"] }, { code: 2, err: `${slug} is permanent, so it never closes. Say what you finished in its channel, or make it temporary first: sidecar task ${slug} kind temporary\n` });
    await words("back to temporary", { slug, args: ["kind", "temporary"] }, { out: `${slug} is temporary\n` });
    await words("not a kind", { slug, args: ["kind", bad] }, { code: 2, err: "kind is permanent or temporary\n" });

    const fresh = make(`lane-${tag}-unassigned`, { state: "unassigned", project: "" });
    await words("no such project", { slug: fresh, args: ["assign", bad] }, { code: 2, err: `no project '${bad}'. One of: acme, cela, home, me, meta\n` });
    await words("an assign", { slug: fresh, args: ["assign", "cela"] }, { out: `${fresh} is on cela, assigned\n` });

    await words("an escalation with no question", { session: id, slug, args: ["escalate"] }, { code: 2, err: "escalate needs the question in quotes\n" });
    await words("options run together", { session: id, slug, args: ["escalate", "Which?", "--options", "one, two"] }, { code: 2, err: "--options got one value holding a comma and a space, so pass one --options per option\n" });
    const asked = await cli({ session: id, slug, args: ["escalate", "Which?", "--options", "one", "--options", "two"] });
    check(
      `${name}: an escalation`,
      new RegExp(`^#1 is on ${slug}, blocked, and (the open sidecar notified the user|notified the user on the Mac, whose click opens Script Editor rather than ${slug} in the sidecar)\\.\nIt settles with sidecar task ${slug} decide <n\\|"words">, and you hear the decision\\.\n$`).test(asked.out),
      `${asked.out}${asked.err}`,
    );
    await words("a verdict with none", { session: id, slug, args: ["judge"] }, { code: 2, err: 'judge needs the verdict in quotes: judge "<verdict>" --pick <n>\n' });
    await words("a verdict", { session: id, slug, args: ["judge", "The first", "--pick", "1"] }, { out: `your verdict is on ${slug}, which still waits on the user\n` });
    await words("a pick that is not there", { session: id, slug, args: ["judge", "The ninth", "--pick", "9"] }, { code: 2, err: "pick one of 1 to 2\n" });
    await words("a settled verdict", { session: id, slug, args: ["judge", "--pick", "1", "--settle"] }, { out: `settled as the Domain Lead's: one\n${slug} is running, and told ${one.title}\n` });
    await words("nothing waits", { slug, args: ["decide", "1"] }, { code: 2, err: "nothing on this task waits on a decision\n" });
    await words("no such thread", { slug, args: ["decide", "1", "--thread", "9"] }, { code: 2, err: "no escalation or hire #9 on this task\n" });
    await words("a decide with nothing", { slug, args: ["decide"] }, { code: 2, err: "decide needs an option's number or your own words\n" });
    await words("a hire with no one", { session: id, slug, args: ["hire"] }, { code: 2, err: "hire needs who, why and the tier in quotes\n" });
    const hired = await cli({ session: id, slug, args: ["hire", "a tester, to drive the CLI, Sonnet xhigh"] });
    check(`${name}: a hire`, hired.out.startsWith(`#2 is on ${slug}, running, and `), `${hired.out}${hired.err}`);
    await words("a decide told the one who asked", { slug, args: ["decide", "1"] }, { out: `settled: Approved: a tester, to drive the CLI, Sonnet xhigh\n${slug} is running, and told ${one.title}\n` });

    const read = await cli({ slug });
    check(`${name}: where it stands, with its history`, read.out.startsWith(`A new title  cela · running\n\nThe user's decisions\n`) && read.out.includes("\nHistory, newest first, "), read.out);
    const json = JSON.parse((await cli({ slug, args: ["--json"] })).out) as Record<string, unknown>;
    check(`${name}: --json is the task, its history and its asks`, ["path", "slug", "title", "task", "entries", "asks"].every((field) => field in json) && !("file" in json), Object.keys(json).join());
    await words("a task that is not there", { slug: "nothing-like-this" }, { code: 1, err: "no artifact matching 'nothing-like-this'\n" });
    const noVerb = await cli({ slug, args: [bad] });
    check(`${name}: not a verb`, noVerb.code === 2 && noVerb.err.startsWith(`no task verb '${bad}'\n\nusage: sidecar task new`), noVerb.err);
    await words("--heard of nothing", { slug: "--heard", args: [bad] }, { code: 2, err: "--heard is turn or message\n" });
    const heard = await cli({ session: id, slug: "--heard", args: ["turn"], input: "words that land" });
    check(`${name}: --heard says where it landed`, heard.out === `in the history of ${SLUG}\n`, `${heard.out}${heard.err}`);

    const madeSlug = `a-new-one-${tag}`;
    await words("a new task prints only its slug", { slug: "new", args: [`A new one ${tag}`] }, { out: `${madeSlug}\n` });
    check(`${name}: and it is there, unassigned`, stateOf(madeSlug) === "unassigned", stateOf(madeSlug));
    await words("a new task with no title", { slug: "new" }, { code: 2, err: 'new needs the task\'s title in quotes: sidecar task new "<title>"\n' });
    const done = make(`lane-${tag}-done`);
    await words("a done from an agent", { session: id, slug: done, args: ["done"] }, { out: `${done} is finished, and waits on the user's mark\n` });
    await words("a done from the user", { slug: done, args: ["done"] }, { out: `${done} is archived\n` });
    noServerCode(name);
  });
};

export const LifecycleLane = { run };
