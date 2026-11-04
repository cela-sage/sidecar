import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { Cdp } from "./cdp.ts";
import { launchChrome } from "./chrome.ts";
import { IsolatedServer } from "./isolated-server.ts";
import { openPage, Report, until } from "./live-page.ts";

const { check } = Report;

interface Tab {
  id: string;
  key?: string;
  kind: string;
  title?: string;
  status?: string;
  window?: string;
}

const A = { key: "aaaaaaa1", name: "Isolated one" };
const B = { key: "bbbbbbb2", name: "Isolated two" };
const C = { key: "ccccccc3", name: "Isolated three" };
const R = { key: "ddddddd4", name: "[Cela] Isolated runs" };
const RUN_PROJECT = "cela";
// The server reads the job list every 15 seconds on a poll, so a wait of one poll past that leaves the next read about 10 seconds off.
const JOB_LIST_MS = 20_000;
const FRESH_ATTACH_MS = 8000;
// The page polls every 5 seconds, so this is long enough for it to have seen a presence change.
const PAGE_SEES_IT_MS = 6500;
const COOKIE_LENGTH = 1292;
const READS_A_LINE = `${process.execPath} -e "process.stdin.setRawMode(true);process.stdin.setEncoding('utf8');let got=0;process.stdout.write('cookie: ');process.stdin.on('data',(chunk)=>{for(const one of chunk){if(one==='\\r'){console.log('got '+got);process.exit(0)}got++}})"`;

const server = await IsolatedServer.start();
const chrome = await launchChrome(1280, 900, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);

try {
  const page = await openPage(cdp);
  const { run } = page;
  const store = `[...document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$pinia._s.values()].find((one) => one.openShell)`;
  const tabs = async (): Promise<Tab[]> => (await fetch(`${server.loopback}/api/dock`)).json() as Promise<Tab[]>;
  const keys = async (): Promise<string> =>
    (await tabs())
      .map((one) => one.key ?? one.kind)
      .sort()
      .join(" ");
  const has = (wanted: string): Promise<boolean> => until(async () => (await keys()) === wanted);
  const tool = (): Promise<string> =>
    run(`document.querySelector('[data-region="dock"] [role="radio"][aria-checked="true"]')?.dataset.value ?? 'none'`);
  const shown = (): Promise<string> =>
    run(
      `(() => { const label = document.querySelector('[data-region="dock"] .tab[data-selected="true"] .label'); return !label ? 'none' : label.dataset.kind === 'session' ? label.textContent.trim() : label.dataset.kind; })()`,
    );
  const focus = (): Promise<string> =>
    run(
      `(() => { const screen = document.activeElement?.closest('[data-region="dock"] .screen'); if (!screen) return document.activeElement?.tagName ?? 'none'; return screen.style.display === 'none' ? 'a hidden screen' : 'the shown screen'; })()`,
    );
  const press = (label: string): Promise<unknown> =>
    run(
      `[...document.querySelectorAll('[data-region="dock"] .bar button')].find((one) => one.textContent.trim() === ${JSON.stringify(label)})?.click()`,
    );
  const offers = (label: string): Promise<boolean> =>
    run(
      `[...document.querySelectorAll('[data-region="dock"] .bar button')].some((one) => one.textContent.trim() === ${JSON.stringify(label)})`,
    );
  const keyboardInShown = async (): Promise<void> => {
    await until(async () => !!(await run(`!!document.querySelector('[data-region="dock"] .xterm-helper-textarea')`)));
    await run(
      `[...document.querySelectorAll('[data-region="dock"] .screen')].find((one) => one.style.display !== 'none')?.querySelector('.xterm-helper-textarea')?.focus()`,
    );
  };
  const state = async (): Promise<string> => `${await tool()} / ${await shown()} / ${await focus()} / ${await keys()}`;

  const movesNothing = async (where: string, conversation: typeof A): Promise<void> => {
    const before = await state();
    server.stop(conversation.key);
    await sleep(PAGE_SEES_IT_MS);
    check(`going offline moves nothing in ${where}`, (await state()) === before, await state());
    server.add(conversation);
    await sleep(PAGE_SEES_IT_MS);
    check(`coming online moves nothing in ${where}`, (await state()) === before, await state());
  };

  server.add(A);
  server.add(B);
  await page.openDocked(server.url, `/c/${A.key}`, "terminal");

  check("Terminal opens a shell", await has("shell"), await keys());
  const names = await run<string>(
    `[...document.querySelectorAll('[data-region="dock"] [role="radio"]')].map((one) => one.textContent.trim()).join(' ')`,
  );
  check("the tools read Terminal, Run, Claude", names === "Terminal Run Claude", names);
  check(
    "New terminal is on Terminal",
    await run<boolean>(`!!document.querySelector('[data-region="dock"] button[aria-label="New terminal"]')`),
  );
  await sleep(2000);
  check("Terminal never attaches", (await keys()) === "shell", await keys());
  check("Terminal offers no Wake or Attach", !(await offers("Wake")) && !(await offers("Attach")));
  await keyboardInShown();
  await movesNothing("Terminal", A);

  await press("Claude");
  check("Claude attaches the conversation in front", await has(`${A.key} shell`), await keys());
  check("and that tab is the window's own", !!(await tabs()).find((one) => one.key === A.key)?.window);
  check("and shows it", await until(async () => (await shown()) === A.name), await shown());
  check("and the keyboard goes in it", await until(async () => (await focus()) === "the shown screen"), await focus());
  check(
    "New terminal is not on Claude",
    !(await run<boolean>(`!!document.querySelector('[data-region="dock"] button[aria-label="New terminal"]')`)),
  );

  await press("Terminal");
  check("Terminal shows its shell again", await until(async () => (await shown()) === "shell"), await shown());
  check("and keeps Claude's tab", (await keys()) === `${A.key} shell`, await keys());
  await press("Claude");
  check("Claude shows the same tab again", await until(async () => (await shown()) === A.name), await shown());
  check("and attaches no second one", (await keys()) === `${A.key} shell`, await keys());

  await run(`${store}.attach(${JSON.stringify(B.key)})`);
  check("a command's tab opens in Claude", await has(`${A.key} ${B.key} shell`), await keys());
  check("and comes to the front", await until(async () => (await shown()) === B.name), await shown());
  await keyboardInShown();
  await movesNothing("Claude, with another conversation's tab in front", A);
  await run(
    `[...document.querySelectorAll('[data-region="dock"] .label')].find((one) => one.textContent.includes(${JSON.stringify(A.name)}))?.click()`,
  );
  await until(async () => (await shown()) === A.name);
  await keyboardInShown();
  await movesNothing("Claude, with the keyboard in the tab in front", A);
  await run(`document.querySelector('textarea:not(.xterm-helper-textarea)')?.focus()`);
  await movesNothing("Claude, with the keyboard in the composer", B);

  await press("Terminal");
  await until(async () => (await tool()) === "terminal");
  await run(`${store}.attach(${JSON.stringify(A.key)}, '/login')`);
  check(
    "a terminal-only command opens Claude from Terminal",
    await until(async () => (await tool()) === "claude"),
    await tool(),
  );
  check("on that conversation", await until(async () => (await shown()) === A.name), await shown());
  const typed = (): Promise<boolean> =>
    run(
      `[...document.querySelectorAll('[data-region="dock"] .screen')].find((one) => one.style.display !== 'none')?.querySelector('.xterm-rows')?.textContent.includes('typed:/login') ?? false`,
    );
  check("and types it", await until(typed), "typed:/login");
  check(
    "and it stays when the conversation moves on, as a command's tab",
    !(await tabs()).find((one) => one.key === A.key)?.window,
  );

  await run(`document.querySelector('[data-region="dock"] .tab[data-selected="true"] .close')?.click()`);
  check("closing the tab closes it", await has(`${B.key} shell`), await keys());
  await sleep(2500);
  check("and it stays closed", (await keys()) === `${B.key} shell`, await keys());
  check("and the dock offers Attach", await offers("Attach"));
  await press("Attach");
  check("which attaches it", await has(`${A.key} ${B.key} shell`), await keys());
  check("and brings the keyboard", await until(async () => (await focus()) === "the shown screen"), await focus());

  await fetch(`${server.loopback}/api/dock/${(await tabs()).find((one) => one.key === A.key)?.id}/close`, {
    method: "POST",
  });
  server.stop(A.key);
  await sleep(PAGE_SEES_IT_MS);
  check("an offline conversation offers Wake", await offers("Wake"));
  check("and does not attach by itself", (await keys()) === `${B.key} shell`, await keys());
  await press("Wake");
  check("Wake attaches it", await has(`${A.key} ${B.key} shell`), await keys());
  await fetch(`${server.loopback}/api/dock/${(await tabs()).find((one) => one.key === A.key)?.id}/close`, {
    method: "POST",
  });
  server.add(A);
  await sleep(PAGE_SEES_IT_MS);

  await page.go(`/c/${B.key}`);
  check(
    "a move in Claude shows the conversation's tab",
    await until(async () => (await shown()) === B.name),
    await shown(),
  );
  await page.go(`/c/${A.key}`);
  check("a move in Claude attaches the conversation in front", await has(`${A.key} ${B.key} shell`), await keys());
  await page.go(`/c/${B.key}`);
  check("a move lets the window's own tab go and keeps a command's", await has(`${B.key} shell`), await keys());

  await sleep(JOB_LIST_MS);
  server.add(C);
  await page.go(`/c/${C.key}`);
  const attachesFresh = await until(async () => (await keys()).includes(C.key), FRESH_ATTACH_MS);
  check("a conversation that just started attaches, before the job list reads it", attachesFresh, await keys());
  server.stop(C.key);
  await page.go(`/c/${B.key}`);
  await has(`${B.key} shell`);

  await press("Terminal");
  await until(async () => (await tool()) === "terminal");
  await page.go(`/c/${A.key}`);
  await sleep(2000);
  check("a move in Terminal attaches nothing", (await keys()) === `${B.key} shell`, await keys());

  await run(`${store}.isOpen = false`);
  const strip = (): Promise<string> =>
    run(
      `[...document.querySelectorAll('[data-region="dock-strip"] .tool .name')].map((one) => one.textContent.trim()).join(' ')`,
    );
  check(
    "the strip reads Terminal, Run, Claude",
    await until(async () => (await strip()) === "Terminal Run Claude"),
    await strip(),
  );
  const claudeTool = `[...document.querySelectorAll('[data-region="dock-strip"] .tool')].find((one) => one.textContent.includes('Claude'))`;
  check(
    "the strip's Claude names what it holds",
    (await run<string>(`${claudeTool}?.querySelector('.holds')?.textContent ?? ''`)).includes(B.name),
  );
  check(
    "its tip offers the conversation in front",
    (await run<string>(`${claudeTool}?.dataset.tip ?? ''`)) === `Attach ${A.name} here`,
  );
  await run(`${claudeTool}?.click()`);
  check("pressing it opens Claude", await until(async () => (await tool()) === "claude"), await tool());
  check("and attaches", await has(`${A.key} ${B.key} shell`), await keys());

  server.add(R);
  await page.go(`/c/${R.key}`);
  const runsStore = `[...document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$pinia._s.values()].find((one) => one.tabOf)`;
  const screen = `[...document.querySelectorAll('[data-region="dock"] .screen')].find((one) => one.style.display !== 'none')`;
  const reads = (text: string): Promise<boolean> =>
    run(`${screen}?.querySelector('.xterm-rows')?.textContent.includes(${JSON.stringify(text)}) ?? false`);
  const hasCursor = (): Promise<boolean> => run(`!!${screen}?.querySelector('.xterm-cursor')`);
  const configs = new Map<string, string>();
  const startRun = async (name: string, command: string): Promise<void> => {
    configs.set(name, command);
    const written = [...configs].map(([one, line]) => ({ name: one, command: line, folder: server.home }));
    writeFileSync(join(server.home, ".claude", "sidecar", "runs.json"), JSON.stringify({ [RUN_PROJECT]: written }));
    await run(
      `${runsStore}.start(${JSON.stringify(RUN_PROJECT)}, { id: 'assistant::${name}', name: ${JSON.stringify(name)} })`,
    );
    await until(async () => (await tool()) === "run" && (await shown()) === "run");
  };
  const statusOf = async (name: string): Promise<string> =>
    (await tabs()).find((one) => one.kind === "run" && one.title === name)?.status ?? "none";
  const paste = (text: string): Promise<unknown> =>
    run(
      `(() => { const data = new DataTransfer(); data.setData('text/plain', ${JSON.stringify(text)}); ${screen}.querySelector('.xterm-helper-textarea').dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })); })()`,
    );
  const enter = (): Promise<unknown> =>
    page.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "Enter",
      code: "Enter",
      windowsVirtualKeyCode: 13,
      nativeVirtualKeyCode: 13,
      text: "\r",
      unmodifiedText: "\r",
    });

  await startRun("reads", READS_A_LINE);
  check(
    "a command in Run takes the keyboard",
    await until(async () => (await focus()) === "the shown screen"),
    await focus(),
  );
  check("and asks", await until(() => reads("cookie:")));
  check("and shows a cursor while it runs", await hasCursor());
  await paste("x".repeat(COOKIE_LENGTH));
  await sleep(300);
  await enter();
  check("a long pasted line reaches a raw reader", await until(() => reads(`got ${COOKIE_LENGTH}`)));
  check("and the run passes", await until(async () => (await statusOf("reads")) === "passed"), await statusOf("reads"));
  check("a finished run says so on its screen", await until(() => reads("Process finished with exit code 0")));
  check("and shows no cursor", await until(async () => !(await hasCursor())));

  await run(`location.reload()`);
  await sleep(500);
  await until(async () => (await shown()) === "run");
  check("and says so again after a reload", await until(() => reads("Process finished with exit code 0")));
  check("with no cursor", await until(async () => !(await hasCursor())));

  await startRun("fails", "printf 'pasted%s\\n' -secret; exit 3");
  check("a failed run names its exit code", await until(() => reads("Process finished with exit code 3")));
  const failure = (): Promise<string> =>
    run(`document.querySelector('[data-region="run-failure"] .lines')?.textContent ?? ''`);
  check(
    "and the page shows its failing lines",
    await until(async () => (await failure()).includes("pasted-secret")),
    await failure(),
  );
  check(
    "which stay out of the event log",
    !readFileSync(join(server.home, ".claude", "sidecar", "events.jsonl"), "utf8").includes("pasted-secret"),
  );
  await press("Terminal");
  await until(async () => (await tool()) === "terminal");
  await press("Run");
  check(
    "and the lines stay after another tab changes",
    await until(async () => (await failure()).includes("pasted-secret")),
    await failure(),
  );
  await startRun("passes", "true");
  await sleep(500);
  await press("Run");
  await run(
    `[...document.querySelectorAll('[data-region="dock"] .tab')].find((one) => one.querySelector('.label')?.textContent.includes('fails'))?.querySelector('.label')?.click()`,
  );
  check(
    "and a change in another run keeps them",
    await until(async () => (await failure()).includes("pasted-secret")),
    await failure(),
  );
  await startRun("killed", "kill -9 $$");
  check("a run a signal killed names the signal", await until(() => reads("Process finished with signal 9")));
  check("and reads as failed", (await statusOf("killed")) === "failed", await statusOf("killed"));

  await startRun("reads", READS_A_LINE);
  check("a rerun starts clean", await until(() => reads("cookie:")));
  check("and brings the cursor back", await until(hasCursor));
  await run(
    `${runsStore}.stop({ id: ${JSON.stringify((await tabs()).find((one) => one.title === "reads")?.id)}, title: 'reads' })`,
  );
  check(
    "Stop ends a run that takes Ctrl+C as a key",
    await until(async () => (await statusOf("reads")) === "stopped"),
    await statusOf("reads"),
  );

  const asked = await run<number>(
    `fetch('/api/runs/${RUN_PROJECT}', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ command: 'true', cols: 80, rows: 24 }) }).then((one) => one.status)`,
  );
  check("the server runs only a configuration, never a command it is sent", asked === 400, String(asked));

  await press("Terminal");
  await until(async () => (await tool()) === "terminal");
  await server.down();
  await until(() => run(`!!document.querySelector('[data-region="listening-stage"] [role="alert"]')`), 15_000);
  await server.up();
  check("after a restart Terminal has a new shell", await has("shell"), await keys());
  await sleep(1500);
  check("and attaches nothing", (await keys()) === "shell", await keys());
} finally {
  cdp.close();
  chrome.stop();
  await server.close();
}
Report.finish();
