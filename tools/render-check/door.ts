import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { Cdp } from "./cdp.ts";
import { launchChrome } from "./chrome.ts";
import { IsolatedServer } from "./isolated-server.ts";
import { openPage, Report, until, type LivePage } from "./live-page.ts";

const { check } = Report;

const KEY = "c0ffee01";
const CONVERSATION = "[Cela] IC conv jago-work";
const TASKS = [
  ["task-one", "Route the backlog"],
  ["task-two", "Tidy the board"],
] as const;
const CHIPS = ["What needs me?", "Route the backlog", "Open a workstream from this conversation"];
const DOOR = '[data-region="ask-door"]';

const chrome = await launchChrome(1280, 900, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);
const errors: string[] = [];
cdp.on("Runtime.exceptionThrown", ({ exceptionDetails }) => {
  const { text, exception } = exceptionDetails as { text: string; exception?: { description?: string } };
  errors.push((exception?.description ?? text).split("\n")[0] ?? text);
});

const door = (page: LivePage) => {
  const text = (selector: string): Promise<string | undefined> =>
    page.run(
      `document.querySelector(${JSON.stringify(`${DOOR} ${selector}`)})?.textContent.replace(/\\s+/g, ' ').trim()`,
    );
  const texts = (selector: string): Promise<string[]> =>
    page.run(
      `[...document.querySelectorAll(${JSON.stringify(`${DOOR} ${selector}`)})].map((el) => el.textContent.replace(/\\s+/g, ' ').trim())`,
    );
  const attr = (selector: string, name: string): Promise<string | undefined> =>
    page.run(
      `document.querySelector(${JSON.stringify(`${DOOR} ${selector}`)})?.getAttribute(${JSON.stringify(name)}) ?? undefined`,
    );
  const has = (selector: string): Promise<boolean> =>
    page.run(`!!document.querySelector(${JSON.stringify(`${DOOR} ${selector}`)})`);
  const click = (selector: string): Promise<unknown> =>
    page.run(`document.querySelector(${JSON.stringify(`${DOOR} ${selector}`)})?.click()`);
  const style = (selector: string, property: string): Promise<string | undefined> =>
    page.run(
      `(() => { const el = document.querySelector(${JSON.stringify(`${DOOR} ${selector}`)}); return el ? getComputedStyle(el)[${JSON.stringify(property)}] : undefined; })()`,
    );
  const disabled = (selector: string): Promise<boolean> =>
    page.run(`document.querySelector(${JSON.stringify(`${DOOR} ${selector}`)})?.disabled === true`);
  const draft = (): Promise<string> =>
    page.run(
      `(() => { const field = document.querySelector(${JSON.stringify(`${DOOR} textarea`)}); return field ? field.value : (document.querySelector(${JSON.stringify(`${DOOR} [contenteditable]`)})?.innerText ?? '').trim(); })()`,
    );
  const key = async (name: string, code: string, keyCode: number, modifiers = 0): Promise<void> => {
    await page.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: name,
      code,
      windowsVirtualKeyCode: keyCode,
      modifiers,
    });
    await page.send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: name,
      code,
      windowsVirtualKeyCode: keyCode,
      modifiers,
    });
  };
  const isOpen = (): Promise<boolean> => until(async () => (await attr(".surface", "data-open")) === "true", 5000);
  const isClosed = (): Promise<boolean> =>
    until(async () => (await attr(".surface", "data-open")) === "false" && !(await has(".panel")), 5000);
  return { attr, click, disabled, draft, has, isClosed, isOpen, key, style, text, texts };
};

const visit = async (withTasks: boolean): Promise<void> => {
  const server = await IsolatedServer.start();
  const artifacts = join(server.home, "artifacts");
  mkdirSync(artifacts, { recursive: true });
  if (withTasks)
    for (const [slug, title] of TASKS)
      writeFileSync(
        join(artifacts, `${slug}.md`),
        `<!-- artifact\nslug:    ${slug}\ntitle:   ${title}\nkind:    temporary\nupdated: 2026-11-02\nstate:   unassigned\n-->\n# ${title}\n`,
      );
  server.add({ key: KEY, name: CONVERSATION });
  try {
    const page = await openPage(cdp);
    const d = door(page);
    await page.send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await page.send("Page.navigate", { url: `${server.url}/manifest.webmanifest` });
    await sleep(300);
    await page.run(`localStorage.setItem('cela-theme', 'light')`);
    await page.send("Page.navigate", { url: `${server.url}/c/${KEY}` });
    check("the door shows as a pill on a conversation", await until(() => d.has(".rest"), 25_000));
    await sleep(1200);

    if (withTasks) {
      console.log("--- with two tasks in the backlog");
      check("the pill counts the backlog", (await d.text(".count")) === "2", String(await d.text(".count")));
      await d.click(".rest");
      check(
        "opening lists the backlog, not the greeting",
        (await until(() => d.has(".inbox"), 5000)) && !(await d.has(".greeting")),
      );
      check(
        "it says how many wait to be routed",
        (await d.text(".inbox-title")) === "Backlog" && (await d.text(".inbox-head .mono-meta")) === "2 to route",
        String(await d.text(".inbox-head")),
      );
      check("the backlog list keeps its border", (await d.style(".inbox-rows", "borderTopWidth")) === "1px");
      const rows = (await d.texts(".inbox-name")).sort();
      const wanted = TASKS.map(([, title]) => title).sort();
      check("and names each task", rows.join("|") === wanted.join("|"), rows.join("|"));
      return;
    }

    console.log("--- the pill and the panel");
    check(
      "the pill says who it is and what it does",
      (await d.text(".who-name")) === "Assistant" &&
        (await d.text(".who-line")) === "acts for you" &&
        (await d.text(".ask")) === "Ask",
    );
    check("an empty backlog shows no count", !(await d.has(".count")));
    check(
      "the pill's Ask button keeps its own style",
      (await d.style(".ask", "height")) === "34px" && (await d.style(".ask", "paddingLeft")) === "14px",
      `${await d.style(".ask", "height")} ${await d.style(".ask", "paddingLeft")}`,
    );
    check("closed, there is no panel", (await d.attr(".surface", "data-open")) === "false" && !(await d.has(".panel")));
    await d.click(".rest");
    check(
      "clicking the pill opens the panel as a dialog",
      (await d.isOpen()) && (await d.attr(".surface", "role")) === "dialog" && (await d.has(".panel")),
    );
    await sleep(800);
    check(
      "the header names the assistant and says none is running",
      (await d.text(".pick-name")) === "Assistant" &&
        (await d.text(".pick-id")) === "new" &&
        (await d.text(".sub-text")) === "No assistant is running · your message starts one",
    );

    console.log("--- greeting, prompts and context");
    check(
      "an empty thread greets",
      (await d.text(".greeting")) === "What should the new assistant work on?",
      String(await d.text(".greeting")),
    );
    const chips = await d.texts(".chip");
    check("and offers three prompts", chips.join("|") === CHIPS.join("|"), chips.join("|"));
    check(
      "the screen in front is offered as context, not yet sent",
      (await d.has('[data-region="door-context"][data-suggested="true"]')) &&
        (await d.text('[data-region="door-context"] .context-name')) === CONVERSATION,
    );
    check(
      "each part of the panel keeps its own style",
      (await d.style(".pick", "height")) === "30px" && (await d.style(".chip", "height")) === "30px",
      `${await d.style(".pick", "height")} ${await d.style(".chip", "height")}`,
    );
    check(
      "Send waits for words, and looks it",
      (await d.disabled(".send")) && (await d.style(".send", "opacity")) === "0.35",
      String(await d.style(".send", "opacity")),
    );
    await d.click(".chip:nth-child(2)");
    await sleep(500);
    check("a prompt fills the field", (await d.draft()) === CHIPS[1], await d.draft());
    check(
      "and takes the context with it",
      !(await d.has('[data-region="door-context"]')) &&
        (await d.text(".context .context-name")) === CONVERSATION &&
        (await d.has(".context .remove")),
    );
    check(
      "Send is ready",
      !(await d.disabled(".send")) && (await until(async () => (await d.style(".send", "opacity")) === "1", 3000)),
    );
    await d.click(".context .remove");
    await sleep(400);
    check("removing the context offers it again", await d.has('[data-region="door-context"][data-suggested="true"]'));

    console.log("--- the picker, Esc and Alt+Enter");
    await d.click('[data-region="door-pick"]');
    await sleep(500);
    check(
      "the name opens the assistant picker",
      (await d.has(".menu")) && (await d.attr('[data-region="door-pick"]', "aria-expanded")) === "true",
    );
    await d.click('[data-region="door-pick"]');
    await sleep(500);
    check(
      "and closes it again",
      !(await d.has(".menu")) && (await d.attr('[data-region="door-pick"]', "aria-expanded")) === "false",
    );
    await page.run(`document.querySelector(${JSON.stringify(`${DOOR} textarea, ${DOOR} [contenteditable]`)})?.focus()`);
    await d.key("Escape", "Escape", 27);
    check("Esc in the field folds the panel back into the pill", await d.isClosed());
    await d.key("Enter", "Enter", 13, 1);
    check("Alt+Enter opens it again", await d.isOpen());
    check("the page raised no error while all of it ran", errors.length === 0, errors.join(" | "));
  } finally {
    await server.close();
    rmSync(artifacts, { recursive: true, force: true });
  }
};

try {
  await visit(false);
  await visit(true);
} finally {
  cdp.close();
  chrome.stop();
}
Report.finish();
