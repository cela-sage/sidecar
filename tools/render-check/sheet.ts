import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { Cdp } from "./cdp.ts";
import { launchChrome } from "./chrome.ts";
import { IsolatedServer } from "./isolated-server.ts";
import { openPage, Report, until } from "./live-page.ts";
import { Pick } from "./pick.ts";

const { check } = Report;

interface Sheet {
  expanded: string;
  grown: string;
  tucked: string;
  header?: string;
  headerTucked?: string;
}

interface Popover {
  heading?: string;
  tell?: string;
}

interface Lead {
  ask?: string;
  save?: string;
  well?: string;
}

const KEY = "c0ffee01";
const [WIDTH, HEIGHT] = [1280, 900];
const PAGE = "<!doctype html><title>Live page</title><h1>Live</h1><p>hello from a live page</p>";
const ARTIFACT = `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Demo page</title>\n<!-- artifact\nslug:    demo\ntitle:   Demo page\nupdated: 2026-11-02T14:10:00.000Z\n-->\n</head>\n<body><h1>Demo page</h1><p>one paragraph</p></body>\n</html>\n`;
const stamped = (slug: string, body: string): string =>
  `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>${slug}</title>\n<!-- artifact\nslug:    ${slug}\ntitle:   ${slug}\nupdated: 2026-11-02T14:10:00.000Z\n-->\n</head>\n<body style="margin:0;padding:24px 48px">${body}</body>\n</html>\n`;
const FILLER = Array.from(
  { length: 5 },
  (_, n) => `Paragraph ${n} says enough to wrap onto a second line in the sheet.`,
);
const PICKS = {
  "pick-page.html": stamped(
    "pick-page",
    `<h1>A page</h1>${FILLER.map((line) => `<p>${line}</p>`).join("")}<p id="target">A block to comment on in a page.</p>`,
  ),
  "pick-nested.html": stamped(
    "pick-nested",
    `<h1>A framed page</h1><p>${FILLER[0]}</p><iframe title="inner" style="border:7px solid #888;margin:30px 0 0 50px;width:600px;height:260px" srcdoc="<body style='margin:0;padding:20px 30px'><p>Above it.</p><p id='target'>A block to comment on inside a frame.</p></body>"></iframe>`,
  ),
  "pick-notes.md": `<!-- artifact\nslug:    pick-notes\ntitle:   Pick notes\nupdated: 2026-11-02\n-->\n# Notes\n\n${FILLER.join("\n\n")}\n\nA block to comment on in notes.\n\nThe end.\n`,
};
const TARGET = `<p id="target" data-cmt="block" data-cmt-label="Smoke block" data-cmt-tell="About smoke:" style="position:fixed;left:40px;top:300px;z-index:2147483000;background:#fff;color:#000;padding:8px">Smoke block</p>`;

const site = createServer((_request, reply) => {
  reply.setHeader("content-type", "text/html");
  reply.end(PAGE);
});
await new Promise<void>((done) => site.listen(0, "127.0.0.1", done));

const server = await IsolatedServer.start();
const artifacts = join(server.home, "artifacts");
const lists = join(server.config, "artifacts");
for (const folder of [artifacts, lists]) mkdirSync(folder, { recursive: true });
writeFileSync(join(artifacts, "demo.html"), ARTIFACT);
for (const [name, text] of Object.entries(PICKS)) writeFileSync(join(artifacts, name), text);
writeFileSync(join(lists, `session-${KEY}`), "demo\npick-page\npick-nested\npick-notes\n");
server.add({ key: KEY, name: "[Cela] IC conv jago-work" });
const { slug: live } = (await (
  await fetch(`${server.loopback}/api/web`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: `http://127.0.0.1:${(site.address() as { port: number }).port}/`, session: KEY }),
  })
).json()) as { slug: string };

const chrome = await launchChrome(WIDTH, HEIGHT, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);

try {
  const page = await openPage(cdp);
  // A note left in the tray asks before the page is left, as it would ask a reader.
  cdp.on("Page.javascriptDialogOpening", () => void page.send("Page.handleJavaScriptDialog", { accept: true }));
  const errors: string[] = [];
  cdp.on("Runtime.exceptionThrown", ({ exceptionDetails }) => {
    const { text, exception } = exceptionDetails as { text: string; exception?: { description?: string } };
    errors.push((exception?.description ?? text).split("\n")[0] ?? text);
  });

  const mouse = async (type: "mouseMoved" | "mousePressed" | "mouseReleased", x: number, y: number): Promise<void> => {
    const pressed = type !== "mouseMoved";
    await page.send("Input.dispatchMouseEvent", {
      type,
      x,
      y,
      button: pressed ? "left" : "none",
      clickCount: pressed ? 1 : 0,
    });
  };
  const key = async (name: string, code: string, keyCode: number, text?: string): Promise<void> => {
    await page.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: name,
      code,
      windowsVirtualKeyCode: keyCode,
      ...(text ? { text } : {}),
    });
    await page.send("Input.dispatchKeyEvent", { type: "keyUp", key: name, code, windowsVirtualKeyCode: keyCode });
  };
  const state = (name: string): Promise<unknown> =>
    page.run(
      `document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$nuxt.payload.state[${JSON.stringify(`$s${name}`)}] ?? null`,
    );
  const armed = (): Promise<unknown> => state("sc:cmt-armed");
  const has = (selector: string): Promise<boolean> => page.run(`!!document.querySelector(${JSON.stringify(selector)})`);
  const press = (selector: string): Promise<unknown> =>
    page.run(
      `[...document.querySelectorAll(${JSON.stringify(selector)})].find((el) => el.getBoundingClientRect().width > 0)?.click()`,
    );
  const sheet = (): Promise<Sheet | undefined> =>
    page.run(`(() => {
      const sheet = document.querySelector('[data-region="artifact-sheet"]');
      if (!sheet) return undefined;
      const head = sheet.querySelector('header.head');
      return { expanded: sheet.dataset.expanded, grown: sheet.dataset.grown, tucked: sheet.dataset.tucked, header: head?.dataset.region, headerTucked: head?.dataset.tucked };
    })()`);
  const open = async (path: string, ready: string): Promise<boolean> => {
    await page.send("Page.navigate", { url: `${server.url}${path}` });
    await until(() =>
      page.run<boolean>(`!!document.querySelector('#__nuxt')?.__vue_app__?.config.globalProperties.$pinia`),
    );
    return until(() => has(ready), 25_000);
  };
  const settles = async (wanted: Partial<Sheet>, timeout = 5000): Promise<Sheet | undefined> => {
    await until(async () => {
      const now = await sheet();
      return !!now && Object.entries(wanted).every(([name, value]) => now[name as keyof Sheet] === value);
    }, timeout);
    return sheet();
  };
  const outline = (shown?: Sheet): string => (shown ? `${shown.expanded}/${shown.grown}/${shown.tucked}` : "none");

  await page.send("Emulation.setDeviceMetricsOverride", {
    width: WIDTH,
    height: HEIGHT,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await page.send("Page.navigate", { url: `${server.url}/manifest.webmanifest` });
  await sleep(300);
  await page.run(`localStorage.setItem('cela-theme', 'light')`);
  await page.send("DOM.enable");

  console.log("--- a live page in the sheet");
  check(
    "a live page opens in the sheet's frame",
    await open(`/c/${KEY}?artifact=${live}`, '[data-region="web-frame"] iframe'),
  );
  const goesLive = await until(
    () => page.run<boolean>(`document.querySelector('[data-region="web-frame"] iframe')?.dataset.state === 'live'`),
    25_000,
  );
  check("its agent greets the frame and the page goes live", goesLive);
  await sleep(1000);
  const frame = await page.run<{ busy?: string; sandbox: boolean; title?: string }>(`(() => {
    const frame = document.querySelector('[data-region="web-frame"] iframe');
    return { busy: document.querySelector('[data-region="web-progress"]')?.dataset.busy, sandbox: !!frame?.getAttribute('sandbox'), title: frame?.title };
  })()`);
  check("the loading line ends once the page has loaded", frame.busy === "false", String(frame.busy));
  check(
    "the frame is sandboxed and named for its page",
    frame.sandbox && frame.title === `Live page ${live}`,
    JSON.stringify(frame),
  );
  await press('[data-region="comment-arm"]');
  await sleep(800);
  check("arming comment mode over a live page reaches the sidecar", (await armed()) === true, String(await armed()));
  await Pick.onBlock({
    name: "a live page",
    page,
    target: Pick.inLiveFrame(page, "p"),
    words: "hello from a live page",
  });

  console.log("--- the sheet grows and shrinks");
  check("a page opens in the sheet", await open(`/c/${KEY}?artifact=demo`, '[data-region="artifact-sheet"]'));
  await sleep(1000);
  const rest = await sheet();
  check(
    "at rest the sheet is a card with its bar",
    rest?.expanded === "false" && rest.grown === "false" && rest.header === "sheet-bar",
    outline(rest),
  );
  await page.run(`document.querySelector('[data-region="artifact-grow"]')?.click()`);
  const grown = await settles({ expanded: "true", grown: "true" });
  check(
    "Fullscreen grows it and the bar becomes the full island",
    grown?.expanded === "true" && grown.grown === "true" && grown.header === "full-island",
    outline(grown),
  );
  await mouse("mouseMoved", 640, 700);
  const tucked = await settles({ headerTucked: "true" }, 6000);
  check(
    "the bar tucks away once the pointer leaves it",
    tucked?.tucked === "true" && tucked.headerTucked === "true",
    outline(tucked),
  );
  await mouse("mouseMoved", 640, 4);
  const peeking = await settles({ headerTucked: "false" });
  check("the pointer at the top edge brings it back", peeking?.headerTucked === "false", outline(peeking));
  await mouse("mouseMoved", 640, 700);
  await key("Escape", "Escape", 27);
  const shrunk = await settles({ expanded: "false", grown: "false" }, 6000);
  check(
    "Esc shrinks it back to a card",
    shrunk?.expanded === "false" && shrunk.grown === "false" && shrunk.header === "sheet-bar",
    outline(shrunk),
  );
  await key("f", "KeyF", 70, "f");
  const byKey = await settles({ expanded: "true", grown: "true" });
  check("F grows it", byKey?.expanded === "true" && byKey.grown === "true", outline(byKey));
  await key("f", "KeyF", 70, "f");
  const again = await settles({ expanded: "false", grown: "false" }, 6000);
  check("F again shrinks it", again?.expanded === "false" && again.grown === "false", outline(again));

  console.log("--- a comment, from arm to the tray");
  check("nothing is armed before the toggle", (await armed()) === false, String(await armed()));
  await page.run(`document.body.insertAdjacentHTML('beforeend', ${JSON.stringify(TARGET)})`);
  await press('[data-region="comment-arm"]');
  await sleep(600);
  check(
    "the toggle arms comment mode and shows its banner",
    (await armed()) === true && (await has('[data-region="comment-banner"]')),
  );
  await mouse("mouseMoved", 60, 312);
  await sleep(300);
  check("hovering a block rings it", await has('[data-region="comment-mode"]'));
  await mouse("mousePressed", 60, 312);
  await mouse("mouseReleased", 60, 312);
  await sleep(700);
  const popover = await page.run<Popover | undefined>(`(() => {
    const root = document.querySelector('[data-region="comment-popover"]');
    if (!root) return undefined;
    return { heading: root.querySelector('.who')?.textContent.replace(/\\s+/g, ' ').trim(), tell: root.querySelector('.tell-body')?.textContent.trim() };
  })()`);
  check(
    "clicking it opens the popover on that block",
    popover?.heading === "blockSmoke block" && popover.tell === "About smoke:",
    JSON.stringify(popover),
  );
  await page.run(`document.querySelector('[data-region="comment-popover"] textarea')?.focus()`);
  await page.send("Input.insertText", { text: "smoke comment" });
  await sleep(300);
  await page.run(
    `[...document.querySelectorAll('[data-region="comment-popover"] button')].find((el) => el.textContent.includes('Add to tray'))?.click()`,
  );
  await sleep(900);
  const toast = await page.run<string | undefined>(
    `document.querySelector('[data-region="toaster"]')?.textContent.replace(/\\s+/g, ' ').trim()`,
  );
  check(
    "Add to tray closes the popover and says so in a toast",
    !(await has('[data-region="comment-popover"]')) && toast === "In the tray · Send notes hands it to Claude",
    toast ?? "no toast",
  );
  check("a mode armed from the button stays armed for the next block", (await armed()) === true);
  await key("Escape", "Escape", 27);
  await sleep(500);
  check(
    "Esc disarms it and drops the banner",
    (await armed()) === false && !(await has('[data-region="comment-banner"]')),
  );

  console.log("--- a question leads with Ask");
  await page.run(`document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$nuxt.payload.state['$ssc:cmt-spot'] = {
    ask: { label: 'Smoke block', place: 'demo', surface: 'artifact', where: 'a block of the artifact demo' },
    excerpt: 'Smoke block', kind: 'block', label: 'Smoke block', tell: 'About smoke:', x: 200, y: 200,
  }`);
  await until(() => has('[data-region="comment-popover"]'));
  const typed = async (text: string): Promise<Lead> => {
    await page.run(`(() => {
      const field = document.querySelector('[data-region="comment-popover"] textarea');
      field.value = ${JSON.stringify(text)};
      field.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await sleep(200);
    return page.run<Lead>(`(() => {
      const root = document.querySelector('[data-region="comment-popover"]');
      return {
        ask: root.querySelector('[data-region="comment-ask"]')?.dataset.variant,
        save: root.querySelector('[data-region="comment-save"]')?.dataset.variant,
        well: root.querySelector('[data-region="comment-well"] .tell-head')?.textContent.trim(),
      };
    })()`);
  };
  const note = await typed("Why does it do this");
  check(
    "a field with no question mark leads with Add to tray and the well says Claude will be told",
    note.ask === "outline" && note.save === "secondary" && note.well === "Claude will be told",
    JSON.stringify(note),
  );
  const question = await typed("Why does it do this? ");
  check(
    "a field ending in ? leads with Ask and the well says the session isn't told",
    question.ask === "primary" && question.save === "outline" && question.well === "Asking on the side",
    JSON.stringify(question),
  );
  const back = await typed("Why does it do this? Fix it");
  check("the buttons keep their places and only the lead moves back", back.ask === "outline" && back.save === "secondary", JSON.stringify(back));

  console.log("--- a pick lands where you point");
  const FRAME = `document.querySelector('[data-region="artifact-page"] iframe')`;
  const picks = [
    ["pick-page", "an .html", `${FRAME}.contentDocument.querySelector('#target')`, "in a page"],
    [
      "pick-nested",
      "a nested frame",
      `${FRAME}.contentDocument.querySelector('iframe').contentDocument.querySelector('#target')`,
      "inside a frame",
    ],
    [
      "pick-notes",
      "a .md",
      `[...${FRAME}.contentDocument.querySelectorAll('p')].find((p) => p.textContent.includes('in notes'))`,
      "in notes",
    ],
  ] as const;
  for (const [slug, name, block, words] of picks) {
    await open(`/c/${KEY}?artifact=${slug}`, '[data-region="artifact-page"] iframe');
    await until(() => page.run<boolean>(`!!(${FRAME}?.contentDocument && ${block})`), 15_000);
    await sleep(800);
    await page.run(`(${block}).scrollIntoView({ block: 'center' })`);
    await sleep(400);
    await Pick.onBlock({ name, page, target: Pick.inFrame(page, block), words });
  }

  check("the page raised no error while all of it ran", errors.length === 0, errors.join(" | "));
} finally {
  cdp.close();
  chrome.stop();
  await server.close();
  site.close();
  rmSync(artifacts, { recursive: true, force: true });
}
Report.finish();
