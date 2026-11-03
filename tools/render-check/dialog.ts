import { execFile } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import { Cdp } from "./cdp.ts";
import { launchChrome } from "./chrome.ts";
import { IsolatedServer } from "./isolated-server.ts";
import { openPage, Report, until } from "./live-page.ts";
import { StubModel } from "./stub-model.ts";

const { check } = Report;

interface Session {
  key: string;
  status?: string;
  waitingFor?: string;
}

interface Tab {
  id: string;
  key?: string;
}

const model = await StubModel.start();
const server = await IsolatedServer.start({ modelUrl: model.url });
const chrome = await launchChrome(1280, 900, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);
const page = await openPage(cdp);
const run = promisify(execFile);
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("CLAUDE")));

const sessions = async (): Promise<Session[]> =>
  (await fetch(`${server.loopback}/api/sessions`)).json() as Promise<Session[]>;
const tabs = async (): Promise<Tab[]> => (await fetch(`${server.loopback}/api/dock`)).json() as Promise<Tab[]>;

const start = async (): Promise<string> => {
  const started = await run(server.claude, ["--bg", "--name", "[Cela] IC dialog", "--", "Reply with ok."], {
    cwd: server.cwd,
    env,
    timeout: 60_000,
  });
  const [key] = started.stdout.replace(/\x1b\[[0-9;]*m/g, "").match(/\b[0-9a-f]{8}\b/) ?? [];
  if (!key) throw new Error(`claude --bg printed no key: ${started.stdout}`);
  if (!(await until(async () => (await sessions()).find((one) => one.key === key)?.status === "idle", 60_000)))
    throw new Error(`${key} never answered`);
  return key;
};

const transcript = (key: string): string => {
  const dir = join(server.config, "projects");
  return readdirSync(dir)
    .flatMap((slug) =>
      readdirSync(join(dir, slug))
        .filter((name) => name.startsWith(key))
        .map((name) => readFileSync(join(dir, slug, name), "utf8")),
    )
    .join("");
};

const stores = `[...document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$pinia._s.values()]`;
const send = (name: string, args = ""): Promise<string> =>
  page.run(
    `${stores}.find((one) => one.switchMode).run(location.pathname.split('/')[2], ${JSON.stringify({ name, args })})`,
  );
const say = (key: string, text: string): Promise<Response> =>
  fetch(`${server.loopback}/api/sessions/${key}/message`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
  });
const screen = (): Promise<string> =>
  page.run(`document.querySelector('[data-region="dock"] .xterm-rows')?.textContent ?? ''`);
const isDockOpen = (): Promise<boolean> => page.run(`${stores}.find((one) => one.openShell).isOpen`);
const toasts = (): Promise<string> => page.run(`document.body.innerText`);

const closeDock = async (): Promise<void> => {
  await page.run(`${stores}.find((one) => one.openShell).isOpen = false`);
  for (const tab of await tabs()) await fetch(`${server.loopback}/api/dock/${tab.id}/close`, { method: "POST" });
};

const pressEsc = (): Promise<unknown> =>
  page.run(`new Promise((done) => {
    const tab = ${stores}.find((one) => one.openShell).tabs[0];
    const socket = new WebSocket(location.origin.replace('http', 'ws') + '/api/dock/' + tab.id);
    socket.onopen = () => { socket.send(JSON.stringify({ kind: 'input', data: '\\u001b' })); setTimeout(() => { socket.close(); done(true); }, 500); };
  })`);

const dockHolds = (key: string): Promise<boolean> =>
  until(async () => (await isDockOpen()) && (await tabs()).some((one) => one.key === key), 15_000);

const seed = async (): Promise<void> => {
  const { stdout } = await run(server.claude, ["--version"], { cwd: server.cwd, env });
  const [version] = stdout.split(" ");
  for (const folder of ["cache", "skills/probe"]) mkdirSync(join(server.config, folder), { recursive: true });
  writeFileSync(
    join(server.config, "cache", "changelog.md"),
    `# Changelog\n\n## ${version}\n\n- The note for this version\n\n## 0.0.1\n\n- An older note\n`,
  );
  writeFileSync(join(server.config, "CLAUDE.md"), "A rule for the check.\n");
  writeFileSync(
    join(server.config, "skills", "probe", "SKILL.md"),
    "---\nname: probe\ndescription: A skill for the check.\n---\nDo nothing.\n",
  );
};

try {
  await seed();
  const key = await start();
  await page.openDocked(server.url, `/c/${key}`);
  await until(() => page.run(`!!${stores}.find((one) => one.switchMode)`));
  await until(async () => (await tabs()).length > 0, 10_000);
  await closeDock();

  const listed = await send("hooks");
  check("/hooks goes to the dock by the list", listed === "docked", listed);
  check("the dock opens on that session", await dockHolds(key), JSON.stringify(await tabs()));
  check(
    "the terminal draws /hooks' own screen",
    await until(async () => /Esc to /.test(await screen()), 15_000),
    (await screen()).slice(-160),
  );
  await say(key, "second message");
  await sleep(5000);
  check("a message waits behind the screen", !transcript(key).includes("second message"));
  await pressEsc();
  check(
    "one Esc in the dock lets it through",
    await until(async () => transcript(key).includes("second message"), 20_000),
    (await sessions()).find((one) => one.key === key)?.status,
  );
  await until(async () => (await sessions()).find((one) => one.key === key)?.status === "idle", 20_000);
  await closeDock();

  const offList = await send("passes");
  check("/passes is on no list, so it goes to the session", offList === "sent", offList);
  check(
    "it leaves the session at dialog open",
    await until(async () => (await sessions()).find((one) => one.key === key)?.waitingFor === "dialog open", 10_000),
  );
  check("the net opens the dock on that session", await dockHolds(key), JSON.stringify(await tabs()));
  check(
    "the terminal draws its screen",
    await until(async () => /Esc to cancel/.test(await screen()), 15_000),
    (await screen()).slice(-160),
  );
  check("a toast says why the dock opened", /\/passes opened a screen/.test(await toasts()));
  await pressEsc();
  await until(async () => (await sessions()).find((one) => one.key === key)?.status === "idle", 20_000);
  await closeDock();

  const printed = await send("color", "blue");
  check("/color blue goes to the session", printed === "sent", printed);
  await sleep(8000);
  check("a command that only prints leaves the dock shut", !(await isDockOpen()) && !(await tabs()).length);

  const context = await send("context");
  check("/context goes to the sidecar's own panel", context === "shown", context);
  check(
    "the panel opens",
    await until(() => page.run(`!!document.querySelector('[role="dialog"][aria-label="Context"]')`), 10_000),
  );
  check("/context opens no terminal", !(await isDockOpen()) && !(await tabs()).length);
  await page.run(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);

  const hasNoScreen = async (): Promise<boolean> =>
    !(await sessions()).find((one) => one.key === key)?.waitingFor && !(await isDockOpen());
  const prints = (said: RegExp): Promise<boolean> => until(async () => said.test(transcript(key)), 15_000);

  check("/status goes to the session", (await send("status")) === "sent");
  check("it prints with no screen", (await prints(/Version: \d/)) && (await hasNoScreen()));
  check("a bare /export names the file itself", (await send("export")) === "shown");
  check("it writes the file with no screen", (await prints(/exported to/)) && (await hasNoScreen()));
  check("a bare /add-dir says what it needs", (await send("add-dir")) === "sent" && (await prints(/Usage: \/add-dir/)));

  const inside = join(server.cwd, "inside");
  const elsewhere = join(server.home, "elsewhere");
  for (const folder of [inside, elsewhere]) mkdirSync(folder, { recursive: true });
  await send("add-dir", inside);
  check("/add-dir inside the folder prints", (await prints(/is inside the current working/)) && (await hasNoScreen()));

  await send("add-dir", elsewhere);
  check("/add-dir outside it opens Claude Code's own question in the dock", await dockHolds(key));
  check(
    "the terminal draws that question",
    await until(async () => /Yes, for this session/.test(await screen()), 15_000),
    (await screen()).slice(-160),
  );
  await pressEsc();
  await until(async () => (await sessions()).find((one) => one.key === key)?.status === "idle", 20_000);
  await closeDock();

  await send("cd", elsewhere);
  check("/cd on an untrusted folder opens its trust question in the dock", await dockHolds(key));
  check(
    "the terminal draws that question",
    await until(async () => /stay put/.test(await screen()), 15_000),
    (await screen()).slice(-160),
  );
  await pressEsc();
  await until(async () => (await sessions()).find((one) => one.key === key)?.status === "idle", 20_000);
  await closeDock();

  await send("cd", inside);
  check("/cd on a trusted folder moves with no terminal", (await prints(/Moved to/)) && (await hasNoScreen()));

  const printsNext = async (name: string, args: string, said: RegExp): Promise<boolean> => {
    const from = transcript(key).length;
    await send(name, args);
    return until(async () => said.test(transcript(key).slice(from)), 15_000);
  };

  const faceIs = (face: string): Promise<boolean> =>
    until(
      () => page.run(`document.querySelector('[data-region="conversation-stage"]')?.dataset.face === '${face}'`),
      10_000,
    );

  check("/artifacts opens the Artifacts tab", (await send("artifacts")) === "shown" && (await faceIs("artifacts")));
  check("/diff opens Review", (await send("diff")) === "shown" && (await faceIs("review")));
  const theme = (): Promise<string> => page.run(`document.documentElement.dataset.theme`);
  const themeBefore = await theme();
  check("/theme switches the theme", (await send("theme")) === "shown" && (await theme()) !== themeBefore);
  check("/theme dark sets it", (await send("theme", "dark")) === "shown" && (await theme()) === "dark");
  check("/theme with anything else refuses", (await send("theme", "blue")) === "failed");
  await send("theme", themeBefore === "dark" ? "dark" : "light");
  const prompt = `${stores}.find((one) => one.switchMode)`;
  await page.run(`${prompt}.text = '/help'; ${prompt}.send()`);
  check(
    "/help opens the slash menu, after its own send clears the draft",
    await until(async () => (await faceIs("conversation")) && (await page.run(`${prompt}.text`)) === "/", 5000),
    await page.run(`${prompt}.text`),
  );
  await page.run(`${prompt}.text = ''`);
  await page.run(
    `navigator.clipboard.writeText = (text) => { window.copied = text; return Promise.resolve(); }; undefined`,
  );
  check("/copy runs in the page", (await send("copy")) === "shown");
  check(
    "it copies the last answer",
    (await page.run(`window.copied`)) === "ok",
    await page.run(`String(window.copied)`),
  );
  check("/copy with a bad number refuses", (await send("copy", "x")) === "failed");
  check("/skills lists a skill", await printsNext("skills", "", /probe \(/));
  check(
    "/release-notes prints this version's notes",
    await printsNext("release-notes", "", /The note for this version/),
  );
  check("and leaves the older ones out", !transcript(key).includes("An older note"));
  check("/memory prints the files in use", await printsNext("memory", "", /: \S*CLAUDE\.md/));
  check("/keybindings prints its file", await printsNext("keybindings", "", /Keyboard shortcuts: /));
  check(
    "/keybindings makes the file",
    readFileSync(join(server.config, "keybindings.json"), "utf8").includes("bindings"),
  );
  check(
    "a path in what a command prints opens in Files",
    await until(() => page.run(`!!document.querySelector('.printed .file')`), 10_000),
  );
  check("a bare /fast says where it stands", await printsNext("fast", "", /Fast mode is o/));
  check("a bare /autocompact says where it stands", await printsNext("autocompact", "", /Auto-compact window: /));
  check("a bare /goal with none says how", await printsNext("goal", "", /No goal set\. Usage/));
  await send("goal", "finish the check");
  await until(async () => /goal_status/.test(transcript(key)), 15_000);
  check("a bare /goal reads the goal", await printsNext("goal", "", /Goal active: finish the check/));
  check("/goal clear still runs", await printsNext("goal", "clear", /Goal cleared/));
  check("a bare /goal after it reads none", await printsNext("goal", "", /No goal set\. Usage/));
  check("none of these opens a screen", await hasNoScreen());
  await until(async () => (await sessions()).find((one) => one.key === key)?.status === "idle", 20_000);

  const settingsFile = join(server.config, "settings.json");
  const isIdle = (): Promise<boolean> =>
    until(async () => (await sessions()).find((one) => one.key === key)?.status === "idle", 20_000);
  const escape = (): Promise<unknown> =>
    page.run(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
  const pill = (): Promise<string> =>
    page.run(`document.querySelector('[data-tip^="Model and effort"]')?.textContent.trim() ?? ''`);
  const levels = `document.querySelector('[role="radiogroup"][aria-label="Effort"]')`;
  const turnRow = async (text: string): Promise<string> => {
    const from = transcript(key).length;
    await say(key, text);
    await until(async () => transcript(key).slice(from).includes('"type":"assistant"'), 20_000);
    await isIdle();
    return (
      transcript(key)
        .slice(from)
        .split("\n")
        .findLast((row) => row.includes('"type":"assistant"')) ?? ""
    );
  };

  const defaultsBefore = readFileSync(settingsFile, "utf8");
  const defaultStays = async (): Promise<boolean> => {
    const isBack = (): boolean => readFileSync(settingsFile, "utf8") === defaultsBefore;
    return (await until(() => Promise.resolve(isBack()), 5000)) && (await sleep(2500), isBack());
  };
  check("a bare /effort opens the pill", (await send("effort")) === "shown");
  check("the pill holds the levels", await until(() => page.run(`!!${levels}`), 5000));
  check("a bare /effort opens no terminal", !(await isDockOpen()) && !(await tabs()).length);
  await page.run(`${levels}.querySelector('[data-tip="Low"]').click()`);
  check("a level picked in the pill says this session only", await prints(/Effort set to low for this session only/));
  check(
    "it opens no screen",
    await until(hasNoScreen, 3000),
    JSON.stringify({
      dock: await isDockOpen(),
      waiting: (await sessions()).find((one) => one.key === key)?.waitingFor,
    }),
  );
  check("the pill reads the pick", await until(async () => (await pill()).endsWith("· Low"), 5000), await pill());
  check("the default stays as it was", await defaultStays(), readFileSync(settingsFile, "utf8"));
  check("the dock stays shut after the pick", !(await isDockOpen()) && !(await tabs()).length);
  check("the next turn runs at it", (await turnRow("after low")).includes('"effort":"low"'));
  check(
    "/effort max typed runs with the same rule",
    await printsNext("effort", "max", /Effort set to max for this session only/),
  );
  check("the max default stays too", await defaultStays(), readFileSync(settingsFile, "utf8"));
  check("the pill reads Max", await until(async () => (await pill()).endsWith("· Max"), 5000), await pill());
  check(
    "a bare /model opens the same pill",
    (await send("model")) === "shown" && (await until(() => page.run(`!!${levels}`), 5000)),
  );
  await escape();

  await printsNext("effort", "xhigh", /Effort set to xhigh for this session only/);
  check(
    "a model pick right behind an effort pick skips the confirm",
    await printsNext("model", "claude-sonnet-4-6", /Sonnet 4\.6/),
    (await screen()).slice(-160),
  );
  await isIdle();
  check("a model that lacks the level lowers it", (await turnRow("on sonnet 4.6")).includes('"effort":"high"'));
  check(
    "and the pill reads the level that ran",
    await until(async () => (await pill()) === "Sonnet 4.6 · High", 5000),
    await pill(),
  );
  await closeDock();
  await send("effort", "low");
  check("/effort on an older model opens its own confirm in the dock", await dockHolds(key));
  check(
    "the terminal draws that confirm",
    await until(async () => /Change effort level/.test(await screen()), 15_000),
    (await screen()).slice(-160),
  );
  await pressEsc();
  await isIdle();
  await closeDock();
  await send("model", "claude-opus-5-5");
  await isIdle();
  check("the model pick leaves the default too", await defaultStays(), readFileSync(settingsFile, "utf8"));

  const panel = `document.querySelector('[role="dialog"][aria-label="Rules"]')`;
  const panelText = (): Promise<string> => page.run(`${panel}?.innerText ?? ''`);
  const fill = (label: string, text: string): Promise<unknown> =>
    page.run(
      `(() => { const field = ${panel}.querySelector('input[aria-label="${label}"]'); field.value = ${JSON.stringify(text)}; field.dispatchEvent(new Event('input', { bubbles: true })); })()`,
    );
  const clickIn = (selector: string): Promise<unknown> => page.run(`${panel}.querySelector('${selector}').click()`);
  const clickTab = (name: string): Promise<unknown> =>
    page.run(
      `[...${panel}.querySelectorAll('[role="tab"]')].find((one) => one.textContent.startsWith('${name}')).click()`,
    );
  const answer = (): Promise<string> => page.run(`${panel}?.querySelector('.answer')?.textContent.trim() ?? ''`);
  const answers = (said: RegExp): Promise<boolean> => until(async () => said.test(await answer()), 10_000);
  const onlyYou = join(inside, ".claude", "settings.local.json");
  const heldIn = (path: string): string => {
    try {
      return readFileSync(path, "utf8");
    } catch {
      return "";
    }
  };

  check("/permissions opens the rules", (await send("permissions")) === "shown");
  check("the panel opens", await until(() => page.run(`!!${panel}`), 5000));
  check("/permissions opens no terminal", !(await isDockOpen()) && !(await tabs()).length);
  check(
    "with no rules it says who answers",
    await until(async () => /No rules, so \S+/.test(await panelText()), 5000),
    await panelText(),
  );

  await fill("Would this run?", "git push origin main");
  check("with no rule the mode decides", await answers(/^No rule answers it, so \S+/), await answer());

  await clickTab("Ask");
  await fill("New rule", "Bash(git push:*");
  check(
    "a rule that doesn't parse says so",
    await until(async () => /Close the bracket/.test(await panelText()), 3000),
  );
  await fill("New rule", "Bash(git push:*)");
  await clickIn('button[data-tip="Add · enter"]');
  check(
    "a new rule saves to Only you, in the session's own folder",
    await until(async () => heldIn(onlyYou).includes("Bash(git push:*)"), 5000),
    heldIn(onlyYou),
  );
  check(
    "the running session asks on it with no restart",
    await answers(/^It asks first, because Bash\(git push:\*\) is in Ask, in Only you\.$/),
    await answer(),
  );

  await page.run(`${panel}.querySelector('button[aria-label="Remove"]').click()`);
  check("X takes it out at once", await until(async () => !heldIn(onlyYou).includes("Bash(git push:*)"), 3000));
  check(
    "and offers Undo",
    await until(async () => /Removed Bash\(git push:\*\)\s*Undo/.test(await panelText()), 3000),
    await panelText(),
  );
  await clickIn(".undo");
  check("Undo puts it back", await until(async () => heldIn(onlyYou).includes("Bash(git push:*)"), 3000));
  await page.run(`${panel}.querySelector('button[aria-label="Remove"]').click()`);
  await until(async () => /Undo/.test(await panelText()), 3000);
  await sleep(5500);
  check("Undo stands for 5 seconds", !/Undo/.test(await panelText()), await panelText());

  await clickTab("Deny");
  await fill("New rule", "Bash(rm -rf:*)");
  await clickIn(".where");
  await page.run(
    `[...${panel}.querySelectorAll('.place')].find((one) => one.textContent.includes('All projects')).click()`,
  );
  await clickIn('button[data-tip="Add · enter"]');
  check(
    "All projects saves to the user file, with every other key kept",
    await until(() => {
      const saved = JSON.parse(readFileSync(settingsFile, "utf8")) as { permissions?: { deny?: string[] } };
      return Promise.resolve(saved.permissions?.deny?.includes("Bash(rm -rf:*)") ?? false);
    }, 3000),
  );
  await fill("Would this run?", "rm -rf dist");
  check(
    "a rule in Deny never runs",
    await answers(/^It never runs, because Bash\(rm -rf:\*\) is in Deny, in All projects\.$/),
    await answer(),
  );
  await clickTab("Allow");
  await fill("New rule", "Bash(rm -rf:*)");
  check("Deny wins, and the field says so", await until(async () => /Deny wins/.test(await panelText()), 3000));
  await fill("New rule", "");
  await escape();

  await page.run(`document.querySelector('[data-tip="Permission mode for this session"]').click()`);
  const rulesRow = `document.querySelector('.rules-row')`;
  check(
    "the Mode pick's last row counts the rules",
    await until(() => page.run(`${rulesRow}?.textContent.includes('1')`), 5000),
  );
  await page.run(`${rulesRow}.click()`);
  check("and opens the same panel", await until(() => page.run(`!!${panel}`), 5000));
  await escape();

  const signIn = await send("login");
  check("/login starts with no terminal", signIn === "shown" && !(await isDockOpen()), signIn);
  check(
    "the browser opens on the sign-in page",
    await until(async () => readFileSync(join(server.home, "opened"), "utf8").includes("oauth/authorize"), 15_000),
  );
  check("a toast says where to sign in", /Sign in on the page/.test(await toasts()));
  const signOut = await send("logout");
  check("/logout runs with no terminal", signOut === "shown" && !(await isDockOpen()), signOut);
  check("a toast says it is done", await until(async () => /Signed out/.test(await toasts()), 10_000));

  const usage = await send("usage");
  check("/usage goes to the session", usage === "sent", usage);
  check(
    "it prints in the conversation",
    await until(async () => /Context: \S+ of \S+ tokens/.test(transcript(key)), 15_000),
  );
  check("/usage opens no screen", !(await sessions()).find((one) => one.key === key)?.waitingFor);

  const release = model.hold();
  await say(key, "a long turn");
  await until(async () => model.held() > 0, 20_000);
  const asked = await send("btw", "what is happening");
  check("/btw goes to the session mid-turn", asked === "sent", asked);
  check("its question reaches the model while the turn runs", await until(async () => model.held() > 1, 8000));
  check("/btw opens no screen", !(await sessions()).find((one) => one.key === key)?.waitingFor);
  const verdict = await fetch(`${server.loopback}/api/sessions/${key}/rules/check`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ command: "rm -rf dist" }),
  }).then((reply) => reply.json() as Promise<{ decision?: string }>);
  check("Would this run? answers mid-turn", verdict.decision === "deny", JSON.stringify(verdict));
  const queued = await send("passes");
  await sleep(25_000);
  check("a command behind a running turn has not opened yet", queued === "sent" && !(await isDockOpen()), queued);
  release();
  check("it opens the dock when the turn ends", await dockHolds(key), JSON.stringify(await tabs()));
  check(
    "/btw answered in the conversation, from the session's own context",
    await until(
      async () => /command-args>what is happening<[\s\S]*local-command-stdout>ok</.test(transcript(key)),
      20_000,
    ),
  );
  await pressEsc();
} catch (error) {
  check("the check ran to its end", false, String(error));
} finally {
  cdp.close();
  chrome.stop();
  await server.close();
  model.close();
}
Report.finish();
