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
  presence?: string;
  lane?: { name: string };
  detail?: string;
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
const shot = async (name: string): Promise<void> => {
  const folder = process.env.DIALOG_SHOTS;
  if (!folder) return;
  await sleep(300);
  const { data } = await page.send<{ data: string }>("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(folder, `${name}.png`), Buffer.from(data, "base64"));
};
const say = (key: string, text: string): Promise<Response> =>
  fetch(`${server.loopback}/api/sessions/${key}/message`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: server.url },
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

const ESC_PRESSES = 3;

const pressEscUntilGone = async (question: RegExp): Promise<number> => {
  for (let presses = 1; presses <= ESC_PRESSES; presses += 1) {
    await pressEsc();
    if (await until(async () => !question.test(await screen()), 3000)) return presses;
  }
  return 0;
};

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

  const listed = await send("scroll-speed");
  check("/scroll-speed goes to the dock by the list", listed === "docked", listed);
  check("the dock opens on that session", await dockHolds(key), JSON.stringify(await tabs()));
  check(
    "the terminal draws /scroll-speed's own screen",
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
  const addDirPresses = await pressEscUntilGone(/Yes, for this session/);
  check("Esc closes that question", addDirPresses > 0, `after ${addDirPresses} presses`);
  await until(async () => (await sessions()).find((one) => one.key === key)?.status === "idle", 20_000);
  await closeDock();

  await send("cd", elsewhere);
  check("/cd on an untrusted folder opens its trust question in the dock", await dockHolds(key));
  check(
    "the terminal draws that question",
    await until(async () => /stay put/.test(await screen()), 15_000),
    (await screen()).slice(-160),
  );
  const cdPresses = await pressEscUntilGone(/stay put/);
  check("Esc closes that question too", cdPresses > 0, `after ${cdPresses} presses`);
  await until(async () => (await sessions()).find((one) => one.key === key)?.status === "idle", 20_000);
  await closeDock();

  await send("cd", inside);
  check(
    "/cd on a trusted folder moves with no terminal",
    (await prints(/Moved to/)) && (await hasNoScreen()),
    (await screen()).slice(-200),
  );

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
  check(
    "/effort on an older model with a warm cache asks nothing",
    await printsNext("effort", "low", /Effort set to low for this session only/),
  );
  check("and opens no screen", await until(hasNoScreen, 3000));
  check("no confirm reaches the transcript", !/Change effort level/.test(transcript(key)));
  check("the next turn on it runs at that level", (await turnRow("low on sonnet 4.6")).includes('"effort":"low"'));
  check(
    "/effort status says the level held",
    await printsNext("effort", "status", /Effort level: low, for this session only/),
  );
  check("the level never touches the file", await defaultStays(), readFileSync(settingsFile, "utf8"));
  await send("effort");
  await until(() => page.run(`!!${levels}`), 5000);
  check(
    "XHigh is dim on Sonnet 4.6",
    await page.run(`${levels}.querySelector('[data-tip="Runs as High on Sonnet 4.6"]')?.ariaDisabled === 'true'`),
  );
  check(
    "the line says the next reply re-reads",
    await page.run(`/re-reads the history/.test(document.querySelector('[role="note"]')?.textContent ?? '')`),
  );
  check(
    "Older models names the one in use",
    await page.run(`document.querySelector('.older-meta')?.textContent === 'Sonnet 4.6'`),
  );
  await shot("pill-warm-light");
  await escape();
  await fetch(`${server.loopback}/api/sessions/${key}/kill`, { method: "POST", headers: { origin: server.url } });
  await until(async () => (await sessions()).find((one) => one.key === key)?.status !== "idle", 10_000);
  await sleep(1500);
  await fetch(`${server.loopback}/api/sessions/${key}/resume`, { method: "POST", headers: { origin: server.url } });
  await isIdle();
  await sleep(2000);
  check("the level survives a resume", (await turnRow("after the resume")).includes('"effort":"low"'));
  await printsNext("effort", "auto", /Effort back to your default for this session/);
  check("/effort auto lets go of it", !(await turnRow("after auto")).includes('"effort":"low"'));
  await printsNext("model", "claude-haiku-4-5", /Haiku 4\.5/);
  await isIdle();
  check("Haiku 4.5 runs with no effort", !(await turnRow("on haiku 4.5")).includes('"effort":"'));
  check("its pill names the model alone", await until(async () => (await pill()) === "Haiku 4.5", 5000), await pill());
  await send("effort");
  await until(() => page.run(`!!${levels}`), 5000);
  check(
    "every level is dim on it",
    await page.run(`[...${levels}.querySelectorAll('[role="radio"]')].every((one) => one.ariaDisabled === 'true')`),
  );
  await shot("pill-haiku-light");
  await escape();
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
  check(
    "adding an Ask and its Undo raise no prompt, and removing it raises one",
    server.owner.asked().length === 1 &&
      server.owner.asked()[0] === "remove Bash(git push:*) from Ask, saved for only you",
    server.owner.asked().join(" | "),
  );
  await page.run(`${panel}.querySelector('button[aria-label="Remove"]').click()`);
  await until(async () => /Undo/.test(await panelText()), 3000);
  await sleep(5500);
  check("Undo stands for 5 seconds", !/Undo/.test(await panelText()), await panelText());

  await clickTab("Allow");
  server.owner.answers(2);
  await fill("New rule", "Bash(git fetch:*)");
  await clickIn('button[data-tip="Add · enter"]');
  check(
    "a cancelled touch on an Allow says so under the field",
    await until(async () => /It isn't saved, because you cancelled Touch ID\./.test(await panelText()), 5000),
    await panelText(),
  );
  check("and the rule isn't written", !heldIn(onlyYou).includes("git fetch"));
  check(
    "and stays typed",
    (await page.run(`${panel}.querySelector('input[aria-label="New rule"]').value`)) === "Bash(git fetch:*)",
  );
  server.owner.hangs();
  await clickIn('button[data-tip="Add · enter"]');
  check(
    "a second Add asks again, and the panel waits",
    await until(async () => /Waiting for your fingerprint\./.test(await panelText()), 3000),
    await panelText(),
  );
  check(
    "and Add is off while it waits",
    await page.run(`${panel}.querySelector('button[data-tip="Add · enter"]').disabled`),
  );
  check(
    "a prompt nobody answers says so",
    await until(async () => /It isn't saved, because nobody answered Touch ID\./.test(await panelText()), 8000),
    await panelText(),
  );
  server.owner.answersAgain();
  server.owner.answers(0);
  await clickIn('button[data-tip="Add · enter"]');
  check(
    "a granted touch saves it",
    await until(async () => heldIn(onlyYou).includes("Bash(git fetch:*)"), 5000),
    heldIn(onlyYou),
  );
  check(
    "and the prompt named it",
    server.owner.asked().at(-1) === "add Bash(git fetch:*) to Allow, saved for only you",
    server.owner.asked().at(-1),
  );
  await page.run(`${panel}.querySelector('button[aria-label="Remove"]').click()`);
  check(
    "taking out an Allow is one press",
    await until(async () => !heldIn(onlyYou).includes("Bash(git fetch:*)"), 3000),
  );
  server.owner.answers(2);
  await clickIn(".undo");
  check(
    "a cancelled Undo on an Allow says it stays removed",
    await until(async () => /It stays removed, because you cancelled Touch ID\./.test(await panelText()), 5000),
    await panelText(),
  );
  check("and keeps its Undo", /Undo/.test(await panelText()));
  check(
    "and the prompt said back",
    server.owner.asked().at(-1) === "put Bash(git fetch:*) back in Allow, saved for only you",
    server.owner.asked().at(-1),
  );
  server.owner.answers(0);
  await until(async () => !/Undo/.test(await panelText()), 7000);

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
  const rulesRow = `[...document.querySelectorAll('.rules-row')].at(-1)`;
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
  await closeDock();

  const config = `document.querySelector('[role="dialog"][aria-label="Config"]')`;
  const configText = (): Promise<string> => page.run(`${config}?.innerText ?? ''`);
  const rowOf = (label: string): string =>
    `[...${config}.querySelectorAll('.row')].find((one) => one.querySelector('.label')?.textContent === ${JSON.stringify(label)})`;
  const settings = (): Record<string, unknown> =>
    JSON.parse(readFileSync(settingsFile, "utf8")) as Record<string, unknown>;
  const typeInto = (selector: string, text: string): Promise<unknown> =>
    page.run(`(() => {
      const field = ${selector};
      field.focus();
      field.value = ${JSON.stringify(text)};
      field.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
  const search = `${config}.querySelector('input[type="search"]')`;

  check("a bare /config opens the screen", (await send("config")) === "shown");
  check("it opens no terminal", !(await isDockOpen()) && !(await tabs()).length);
  check(
    "it draws Claude Code's own rows, by group",
    await until(
      async () => /MODEL AND PERMISSIONS/i.test(await configText()) && /Verbose output/.test(await configText()),
      8000,
    ),
    (await configText()).slice(0, 200),
  );
  check("it says these change your defaults", /These change your defaults/.test(await configText()));
  const total: number = await page.run(`${config}.querySelectorAll('.row').length`);
  check("every listed row is drawn", total >= 30, String(total));
  await shot("config-list-light");
  check(
    "the switch stands where the row does",
    await page.run(`${rowOf("Verbose output")}.querySelector('[role="switch"]').ariaChecked === 'false'`),
  );
  await page.run(`${rowOf("Verbose output")}.querySelector('[role="switch"]').click()`);
  check(
    "a switch saves at once",
    await until(() => Promise.resolve(settings().verbose === true), 5000),
    readFileSync(settingsFile, "utf8"),
  );
  check("and says so", await until(() => page.run(`${rowOf("Verbose output")}.innerText.includes('Saved')`), 3000));
  const planRow = rowOf("Use auto mode during plan");
  const promptsBefore = server.owner.asked().length;
  await page.run(`${planRow}.querySelector('[role="switch"]').click()`);
  check(
    "tightening a row is one press",
    await until(() => Promise.resolve(settings().useAutoModeDuringPlan === false), 5000),
  );
  check("and raises no prompt", server.owner.asked().length === promptsBefore, server.owner.asked().join(" | "));
  // The file changes before the reply lands, and until then the switch still reads on, so a press would tighten it again.
  check("and the row hears it", await until(() => page.run(`${planRow}.innerText.includes('Saved')`), 3000));
  server.owner.answers(2);
  await page.run(`${planRow}.querySelector('[role="switch"]').click()`);
  check(
    "a cancelled touch on loosening it says so under the row",
    await until(
      () => page.run(`/It stays as it was, because you cancelled Touch ID\\./.test(${planRow}.innerText)`),
      5000,
    ),
    await page.run(`${planRow}.innerText`),
  );
  check("and the setting stays", settings().useAutoModeDuringPlan === false, readFileSync(settingsFile, "utf8"));
  check(
    "and the prompt named it",
    server.owner.asked().at(-1) === "turn on Use auto mode during plan",
    server.owner.asked().at(-1),
  );
  server.owner.answers(0);
  server.owner.hangs();
  await page.run(`${planRow}.querySelector('[role="switch"]').click()`);
  check(
    "the row waits for the fingerprint",
    await until(() => page.run(`${planRow}.innerText.includes('Waiting for your fingerprint')`), 3000),
    await page.run(`${planRow}.innerText`),
  );
  await until(() => page.run(`/nobody answered Touch ID/.test(${planRow}.innerText)`), 8000);
  server.owner.answersAgain();
  await page.run(`${planRow}.querySelector('[role="switch"]').click()`);
  check(
    "a granted touch loosens it",
    await until(() => Promise.resolve(settings().useAutoModeDuringPlan === true), 5000),
  );

  await page.run(`${rowOf("Time format")}.querySelector('.choice').click()`);
  await until(() => page.run(`!!document.querySelector('[role="menu"][aria-label="Time format"]')`), 3000);
  await shot("config-choice-light");
  await page.run(
    `[...document.querySelectorAll('[role="menu"][aria-label="Time format"] [role="menuitemradio"]')].find((one) => one.textContent.trim() === '24-hour').click()`,
  );
  check(
    "a pick shows the new value",
    await until(
      () => page.run(`${rowOf("Time format")}.querySelector('.choice').textContent.includes('24-hour')`),
      5000,
    ),
  );
  check(
    "the menu closes",
    await until(() => page.run(`!document.querySelector('[role="menu"][aria-label="Time format"]')`), 2000),
  );

  await typeInto(`${rowOf("Language")}.querySelector('input')`, "Italiano");
  await page.run(
    `${rowOf("Language")}.querySelector('input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`,
  );
  check(
    "enter saves a field",
    await until(() => Promise.resolve(settings().language === "Italiano"), 5000),
    readFileSync(settingsFile, "utf8"),
  );

  check(
    "a switch, a pick and a field that decide nothing raise no prompt",
    !server.owner.asked().some((one) => /verbose|timeFormat|language/.test(one)),
    server.owner.asked().join(" | "),
  );

  const guarded = rowOf("Continue automatically at usage limit");
  await page.run(`${guarded}.querySelector('[role="switch"]').click()`);
  check(
    "a guarded row turns off here",
    await until(() => Promise.resolve(settings().autoContinueAtUsageLimit === false), 5000),
    readFileSync(settingsFile, "utf8"),
  );
  await page.run(`${guarded}.querySelector('[role="switch"]').click()`);
  check(
    "and turning it on says only Claude Code's panel can, and offers it",
    await until(
      () => page.run(`/its own panel/.test(${guarded}.innerText) && /Open .config/.test(${guarded}.innerText)`),
      5000,
    ),
    await page.run(`${guarded}.innerText`),
  );
  check("the row stays as it was", settings().autoContinueAtUsageLimit === false);
  await shot("config-refused-light");
  check(
    "a locked row draws its lock",
    await page.run(`!!${rowOf("Thinking mode")}.querySelector('[aria-label="Locked"]')`),
  );
  await page.run(`${rowOf("Thinking mode")}.querySelector('[role="switch"]').click()`);
  await sleep(500);
  check(
    "and a press on it changes nothing",
    await page.run(`!/stays as it was/.test(${rowOf("Thinking mode")}.innerText)`),
  );

  await page.run(
    `[...${config}.querySelectorAll('[role="tab"]')].find((one) => one.textContent.includes('Changed')).click()`,
  );
  const changed: string[] = await page.run(`[...${config}.querySelectorAll('.label')].map((one) => one.textContent)`);
  check(
    "Changed holds the rows set here, against the defaults a fresh folder lists",
    ["Language", "Time format", "Verbose output"].every((one) => changed.includes(one)) && !changed.includes("Theme"),
    changed.join(", "),
  );
  check("Model is not among them, because it reads the running session", !changed.includes("Model"));
  await send("theme", "dark");
  await shot("config-changed-dark");
  await send("theme", "light");
  await page.run(`${rowOf("Verbose output")}.querySelector('.reset').click()`);
  check(
    "a row goes back to its default",
    await until(() => Promise.resolve(settings().verbose === false), 5000),
    readFileSync(settingsFile, "utf8"),
  );
  check("and leaves Changed", await until(async () => !/Verbose output/.test(await configText()), 3000));
  await page.run(`${rowOf("Language")}.querySelector('.reset').click()`);
  check(
    "Language goes back with no language written",
    await until(() => Promise.resolve(!settings().language), 5000),
    readFileSync(settingsFile, "utf8"),
  );
  await page.run(
    `[...${config}.querySelectorAll('[role="tab"]')].find((one) => one.textContent.includes('All')).click()`,
  );

  await typeInto(search, "mode");
  check(
    "the search reads the label and the key",
    (await until(
      async () => / of \d+/.test(await page.run(`${config}.querySelector('.count')?.textContent ?? ''`)),
      3000,
    )) &&
      /Default permission mode/.test(await configText()) &&
      !/Verbose output/.test(await configText()),
  );
  await typeInto(search, "vimm");
  check("nothing matching says so", await until(async () => /No setting matches vimm/.test(await configText()), 3000));
  await typeInto(search, "");

  await page.run(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
  check("esc closes it", await until(() => page.run(`!${config}`), 3000));
  check(
    "/settings opens the same screen",
    (await send("settings")) === "shown" && (await until(() => page.run(`!!${config}`), 3000)),
  );
  await page.run(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
  const setByWords = await send("config", "verbose=true");
  check(
    "/config key=value still runs in the session",
    setByWords === "sent" && (await until(() => Promise.resolve(settings().verbose === true), 8000)),
    `${setByWords}, verbose ${settings().verbose}, waiting for ${(await sessions()).find((one) => one.key === key)?.waitingFor}, dock ${await isDockOpen()}`,
  );
  check(
    "and needs no screen",
    await until(hasNoScreen, 5000),
    `waiting for ${(await sessions()).find((one) => one.key === key)?.waitingFor}, dock ${await isDockOpen()}`,
  );

  await fetch(`${server.loopback}/api/sessions/${key}/kill`, { method: "POST", headers: { origin: server.url } });
  await until(() => page.run(`${stores}.find((one) => one.resume)?.isOffline === true`), 15_000);
  await send("config");
  check(
    "offline it says so, and offers Resume",
    (await until(async () => /Offline, so it can't read your config/.test(await configText()), 5000)) &&
      /Resume/.test(await configText()),
  );
  await send("theme", "dark");
  await shot("config-offline-dark");

  console.log("--- a message after /stop");
  const stopped = await start();
  const stoppedRow = async (): Promise<Session | undefined> => (await sessions()).find((one) => one.key === stopped);
  await fetch(`${server.loopback}/api/sessions/${stopped}/command`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: server.url },
    body: JSON.stringify({ name: "stop", args: "" }),
  });
  check("/stop takes it offline", await until(async () => (await stoppedRow())?.presence === "offline", 30_000));
  await say(stopped, "back again");
  check(
    "a message brings it back",
    await until(
      async () => (await stoppedRow())?.presence === "online" && transcript(stopped).includes("back again"),
      60_000,
    ),
    JSON.stringify(await stoppedRow()),
  );
  check(
    "and it reads neither done nor stopped once it is back",
    await until(async () => {
      const row = await stoppedRow();
      return row?.lane?.name !== "done" && row?.detail !== "stopped from session";
    }, 6000),
    JSON.stringify(await stoppedRow()),
  );
} catch (error) {
  check("the check ran to its end", false, String(error));
} finally {
  cdp.close();
  chrome.stop();
  await server.close();
  model.close();
}
Report.finish();
