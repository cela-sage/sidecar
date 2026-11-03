import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { Cdp } from "./cdp.ts";
import { launchChrome } from "./chrome.ts";
import { IsolatedServer } from "./isolated-server.ts";
import { openPage, Report, until } from "./live-page.ts";
import { Png } from "./png.ts";

const { check } = Report;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Point {
  x: number;
  y: number;
}

const SLUG = "conv";
const JAGO = "c0ffee01";
const [AGENT, YOURS, RAISE, ROOT, REPLY, PANE_RAISE] = ["a1a1a1a1", "b2b2b2b2", "c3c3c3c3", "d4d4d4d4", "e5e5e5e5", "e6e6e6e6"];
const SCALE = 2;
const [WIDTH, HEIGHT] = [1280, 900];
const at = (second: number): string => new Date(Date.UTC(2026, 10, 2, 14, 0, second)).toISOString();
const rgb = (pixel: string): number[] => pixel.split(",").map(Number);

const server = await IsolatedServer.start();
const channel = join(server.config, "sidecar", "channels", `${SLUG}.jsonl`);
mkdirSync(dirname(channel), { recursive: true });
mkdirSync(join(server.home, "artifacts"), { recursive: true });
writeFileSync(
  join(server.home, "artifacts", `${SLUG}.md`),
  `<!-- artifact\nslug:    ${SLUG}\ntitle:   Conversation\nkind:    permanent\nupdated: 2026-11-02\nproject: cela\nstate:   running\n-->\n# Conversation\n`,
);
server.add({ key: JAGO, name: "[Cela] IC conv jago-work" });
await fetch(`${server.loopback}/api/tasks/${SLUG}/channel`);
const line = (entry: object): void => appendFileSync(channel, `${JSON.stringify({ kind: "post", mentions: { keys: [], outside: [] }, ...entry })}\n`);
line({ id: AGENT, at: at(1), by: JAGO, text: "The row menu order is ready for review." });
line({ id: YOURS, at: at(2), by: "YOU", text: "Thanks, I will read it tonight." });
line({ id: RAISE, at: at(3), by: JAGO, text: "@boss Ship the row menu today?", mentions: { keys: [], outside: [], boss: true } });
line({ id: ROOT, at: at(4), by: JAGO, text: "A post with a thread." });
line({ id: REPLY, at: at(5), by: JAGO, thread: ROOT, text: "A reply in the thread." });
line({ id: PANE_RAISE, at: at(6), by: JAGO, thread: ROOT, text: "@boss Is the thread fine?", mentions: { keys: [], outside: [], boss: true } });
for (let n = 0; n < 30; n++) line({ id: `f${String(n).padStart(7, "0")}`, at: at(10 + n), by: JAGO, text: `Filler post ${n + 1}, so the first ones sit above the fold.` });

const chrome = await launchChrome(WIDTH, HEIGHT, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);

try {
  const page = await openPage(cdp);
  const errors: string[] = [];
  cdp.on("Runtime.exceptionThrown", ({ exceptionDetails }) => {
    const { text, exception } = exceptionDetails as { text: string; exception?: { description?: string } };
    errors.push((exception?.description ?? text).split("\n")[0] ?? text);
  });
  const store = (id: string): string =>
    `document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$pinia._s.get(${JSON.stringify(id)})`;
  const post = (id: string): string => `document.querySelector('[data-region="channel-log"] [data-post="${id}"]')`;
  const menu = `document.querySelector('[data-region="channel-more"]')`;
  const boxOf = (element: string): Promise<Box | undefined> =>
    page.run(`(() => { const el = ${element}; if (!el) return undefined; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`);
  const mouse = (type: string, to: Point): Promise<unknown> =>
    page.send("Input.dispatchMouseEvent", { type, x: to.x, y: to.y, button: type === "mouseMoved" ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1 });
  const centre = (box: Box): Point => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 });
  const hover = async (box: Box | undefined): Promise<void> => {
    if (box) await mouse("mouseMoved", centre(box));
    await sleep(450);
  };
  const click = async (box: Box | undefined): Promise<void> => {
    await hover(box);
    if (!box) return;
    await mouse("mousePressed", centre(box));
    await mouse("mouseReleased", centre(box));
    await sleep(600);
  };
  const key = async (name: string, code: number, text?: string): Promise<void> => {
    for (const type of ["keyDown", "keyUp"]) await page.send("Input.dispatchKeyEvent", { type, key: name, code: name, windowsVirtualKeyCode: code, ...(text && type === "keyDown" ? { text } : {}) });
    await sleep(500);
  };
  const reveal = async (id: string): Promise<void> => {
    await page.run(`${post(id)}.scrollIntoView({ block: 'center' })`);
    await sleep(300);
  };
  const openMore = async (id: string): Promise<void> => {
    await reveal(id);
    await hover(await boxOf(post(id)));
    await click(await boxOf(`${post(id)}.querySelector('[aria-label="More actions"]')`));
    await until(() => page.run<boolean>(`!!${menu}`));
    await sleep(300);
  };
  const labels = (): Promise<{ key: string; label: string; meta: string; tip: string }[]> =>
    page.run(`[...${menu}.querySelectorAll('[role="menuitem"]')].map((one) => ({ key: one.dataset.item, label: one.querySelector('.label').textContent.trim(), meta: one.querySelector('.meta')?.textContent.trim() ?? '', tip: one.dataset.tip }))`);
  const names = async (): Promise<string> => (await labels()).map((one) => one.label).join(" | ");
  const pixels = async (): Promise<(x: number, y: number) => number[]> => {
    const { data } = await page.send<{ data: string }>("Page.captureScreenshot", { format: "png" });
    const decoded = Png.decode(Buffer.from(data, "base64"));
    return (x, y) => rgb(decoded.at(Math.round(x * SCALE), Math.round(y * SCALE)));
  };
  const colorOf = async (token: string): Promise<number[]> => {
    const css = await page.run<string>(`(() => { const probe = document.createElement('div'); probe.style.background = 'var(--${token})'; document.body.append(probe); const color = getComputedStyle(probe).backgroundColor; probe.remove(); return color; })()`);
    return (css.match(/\d+/g) ?? []).slice(0, 3).map(Number);
  };
  const clipboard = (): Promise<string> => page.run(`navigator.clipboard.readText()`);
  const clear = (): Promise<unknown> => page.run(`navigator.clipboard.writeText('nothing yet')`);
  const shoot = async (name: string): Promise<void> => {
    if (!process.env.MORE_SHOTS) return;
    const { data } = await page.send<{ data: string }>("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(process.env.MORE_SHOTS, `${name}.png`), Buffer.from(data, "base64"));
  };

  await cdp.send("Browser.grantPermissions", { permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"], origin: new URL(server.url).origin });
  await page.send("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: HEIGHT, deviceScaleFactor: SCALE, mobile: false });
  await page.send("Page.navigate", { url: `${server.url}/manifest.webmanifest` });
  await sleep(300);
  await page.run(`localStorage.setItem('cela-theme', 'light')`);
  await page.send("Page.navigate", { url: `${server.url}/c/${JAGO}` });
  await until(() => page.run<boolean>(`!!document.querySelector('#__nuxt')?.__vue_app__?.config.globalProperties.$pinia`));
  await sleep(1500);
  await page.run(`${store("task")}.show({ slug: ${JSON.stringify(SLUG)} })`);
  await until(() => page.run<boolean>(`!!${post(AGENT)}`));
  await sleep(1500);

  const agentName = await page.run<string>(`${post(AGENT)}.querySelector('.name').textContent.trim()`);

  await reveal(AGENT);
  await hover(await boxOf(post(AGENT)));
  const bar = await page.run<string[]>(`[...${post(AGENT)}.querySelectorAll('[role="toolbar"] button')].map((one) => one.getAttribute('aria-label'))`);
  check("the bar ends with Reply in thread and More actions", bar.slice(-2).join("|") === "Reply in thread|More actions", bar.join("|"));

  for (const theme of ["light", "dark"]) {
    await page.run(`document.documentElement.setAttribute('data-theme', '${theme}')`);
    await sleep(900);
    console.log(`--- ${theme}`);

    await openMore(AGENT);
    check(`${theme}: an agent's post offers its conversation, Copy link and Copy id`, (await names()) === `Open ${agentName}'s conversation | Copy link | Copy id`, await names());
    const items = await labels();
    check(`${theme}: Copy id shows the post's id beside it, and the tips say what each does`, items[2]?.meta === AGENT && items[0]?.tip === `Open ${agentName}'s conversation in the tree` && items[1]?.tip === "Copy link · {L}" && items[2]?.tip === "For sidecar task … react, in the CLI", JSON.stringify(items));
    const panel = await boxOf(menu);
    const bar2 = await boxOf(`${post(AGENT)}.querySelector('[role="toolbar"]')`);
    check(`${theme}: the menu is 252 wide, below the bar and inside the window`, !!panel && !!bar2 && Math.abs(panel.w - 252) < 1 && panel.y >= bar2.y + bar2.h && panel.x >= 0 && panel.x + panel.w <= WIDTH && panel.y + panel.h <= HEIGHT, JSON.stringify({ panel, bar2 }));
    check(`${theme}: the bar stays out while its menu is open`, (await page.run<number>(`Number(getComputedStyle(${post(AGENT)}.querySelector('[role="toolbar"]')).opacity)`)) > 0.95);
    const seen = await pixels();
    if (panel) check(`${theme}: the menu sits on the raised surface`, seen(panel.x + panel.w - 6, panel.y + 4).join() === (await colorOf("raised")).join(), `${seen(panel.x + panel.w - 6, panel.y + 4)} against ${await colorOf("raised")}`);
    const row = await boxOf(`${menu}.querySelector('[data-item="link"]')`);
    await hover(row);
    if (row) {
      const clip = { x: row.x, y: row.y, width: row.w, height: row.h, scale: 1 };
      const { data } = await page.send<{ data: string }>("Page.captureScreenshot", { format: "png", clip });
      const lit = rgb(Png.decode(Buffer.from(data, "base64")).at(Math.round((row.w - 4) * SCALE), Math.round((row.h / 2) * SCALE)));
      check(`${theme}: a hovered row takes the sunken tint`, lit.join() === (await colorOf("sunken")).join(), `${lit}`);
    }
    await shoot(`more-agent-${theme}`);

    await clear();
    await click(await boxOf(`${menu}.querySelector('[data-item="link"]')`));
    check(`${theme}: Copy link puts the post's address on the clipboard and closes the menu`, (await clipboard()) === `${new URL(server.url).origin}/#/channel/${SLUG}/${AGENT}` && !(await page.run<boolean>(`!!${menu}`)), await clipboard());
    await openMore(AGENT);
    await clear();
    await key("l", 76, "l");
    check(`${theme}: L copies the link with the menu open`, (await clipboard()).endsWith(`/#/channel/${SLUG}/${AGENT}`) && !(await page.run<boolean>(`!!${menu}`)), await clipboard());
    await openMore(AGENT);
    await click(await boxOf(`${menu}.querySelector('[data-item="id"]')`));
    check(`${theme}: Copy id puts the id on the clipboard`, (await clipboard()) === AGENT, await clipboard());
  }

  await page.run(`document.documentElement.setAttribute('data-theme', 'light')`);
  await sleep(600);
  await openMore(YOURS);
  check("your own post has only the copies", (await names()) === "Copy link | Copy id", await names());
  await key("Escape", 27);

  await openMore(RAISE);
  check("a waiting @boss post offers its conversation, Mark read, Copy link and Copy id, in that order", (await names()) === `Open ${agentName}'s conversation | Mark read | Copy link | Copy id`, await names());
  await key("Escape", 27);

  await page.run(`${store("channel")}.thread = ${JSON.stringify(ROOT)}`);
  await until(() => page.run<boolean>(`!!document.querySelector('[data-region="channel-thread"]')`));
  await sleep(600);
  const inPane = (id: string): string => `document.querySelector('[data-region="channel-thread"] [data-post="${id}"]')`;
  const paneBar = (id: string): Promise<string[]> => page.run(`[...${inPane(id)}.querySelectorAll('[role="toolbar"] button')].map((one) => one.getAttribute('aria-label'))`);
  const openPaneMore = async (id: string): Promise<void> => {
    await page.run(`${inPane(id)}.scrollIntoView({ block: 'center' })`);
    await sleep(300);
    await hover(await boxOf(inPane(id)));
    await click(await boxOf(`${inPane(id)}.querySelector('[aria-label="More actions"]')`));
    await until(() => page.run<boolean>(`!!${menu}`));
    await sleep(300);
  };
  for (const theme of ["light", "dark"]) {
    await page.run(`document.documentElement.setAttribute('data-theme', '${theme}')`);
    await sleep(600);
    for (const id of [ROOT, REPLY, PANE_RAISE]) {
      const bar = await paneBar(id);
      check(`${theme}: the thread's bar on ${id} ends with More actions and has no Reply in thread`, bar.at(-1) === "More actions" && !bar.includes("Reply in thread"), bar.join("|"));
    }
    await openPaneMore(ROOT);
    check(`${theme}: the parent in the thread offers its conversation, Copy link and Copy id`, (await names()) === `Open ${agentName}'s conversation | Copy link | Copy id`, await names());
    await shoot(`more-parent-${theme}`);
    await key("Escape", 27);
    await openPaneMore(REPLY);
    check(`${theme}: a reply in the thread offers its conversation, Copy link and Copy id`, (await names()) === `Open ${agentName}'s conversation | Copy link | Copy id`, await names());
    await shoot(`more-reply-${theme}`);
    await clear();
    await click(await boxOf(`${menu}.querySelector('[data-item="link"]')`));
    check(`${theme}: Copy link on a reply puts the reply's address on the clipboard`, (await clipboard()) === `${new URL(server.url).origin}/#/channel/${SLUG}/${REPLY}`, await clipboard());
    await openPaneMore(PANE_RAISE);
    check(`${theme}: a waiting @boss reply in the thread offers Mark read after the conversation`, (await names()) === `Open ${agentName}'s conversation | Mark read | Copy link | Copy id`, await names());
    await key("Escape", 27);
    check(`${theme}: Esc closes the thread's menu alone, and the thread stays`, !(await page.run<boolean>(`!!${menu}`)) && (await page.run<boolean>(`!!document.querySelector('[data-region="channel-thread"]')`)));
  }
  await page.run(`document.documentElement.setAttribute('data-theme', 'light')`);
  await sleep(400);
  await openMore(AGENT);
  await key("Escape", 27);
  check("Esc closes the menu alone, and the thread stays", !(await page.run<boolean>(`!!${menu}`)) && (await page.run<boolean>(`!!document.querySelector('[data-region="channel-thread"]')`)));
  await page.run(`${store("channel")}.thread = undefined`);
  await sleep(400);

  const hasRow = (): Promise<boolean> => page.run(`${store("notices")}.raises.some((row) => row.id === 'raise:${RAISE}')`);
  await page.run(`${store("notices")}.load()`);
  await sleep(600);
  check("the raise has a row in the bell", await hasRow());
  const raisedCount = async (): Promise<number> => ((await (await fetch(`${server.loopback}/api/channels`)).json()) as Record<string, { raised: number }>)[SLUG]?.raised ?? 0;
  const counted = await raisedCount();
  const red = (): Promise<{ raise: string; kept: boolean; tint: string }> =>
    page.run(`({ raise: ${post(RAISE)}.dataset.raise, kept: ${store("channel")}.room.raised.includes('${RAISE}'), tint: getComputedStyle(${post(RAISE)}).backgroundColor })`);
  const waiting = await red();
  await openMore(RAISE);
  await shoot("more-raise-light");
  await click(await boxOf(`${menu}.querySelector('[data-item="read"]')`));
  await sleep(600);
  check("Mark read clears its bell row", !(await hasRow()));
  const cleared = await red();
  check("and the post's red goes with it, because the channel no longer lists it as raised", waiting.raise === "waiting" && waiting.tint !== cleared.tint && cleared.raise === "none" && !cleared.kept, JSON.stringify({ waiting, cleared }));
  check("and the tree's count of raises drops by one", (await raisedCount()) === counted - 1, `${counted} ${await raisedCount()}`);
  await openMore(RAISE);
  check("the menu no longer offers Mark read for it", !(await names()).includes("Mark read"), await names());
  await key("Escape", 27);
  const stored = await (await fetch(`${server.loopback}/api/notices`)).json() as { read: string[]; raises: { post: string }[] };
  check("the server keeps it read and no longer lists it as waiting", stored.read.includes(`raise:${RAISE}`) && !stored.raises.some((one) => one.post === RAISE), JSON.stringify(stored.read));

  await openMore(AGENT);
  await click(await boxOf(`${menu}.querySelector('[data-item="open"]')`));
  await until(() => page.run<boolean>(`!document.querySelector('[data-region="channel-front"]')`), 8000);
  check(
    "Open conversation leaves the channel for the agent's conversation",
    (await page.path()) === `/c/${JAGO}` && !(await page.run<boolean>(`!!document.querySelector('[data-region="channel-front"]')`)) && (await page.run<boolean>(`!!document.querySelector('[data-region="conversation"]')`)),
    await page.path(),
  );

  await page.send("Page.navigate", { url: `${server.url}/#/channel/${SLUG}/${AGENT}` });
  await until(() => page.run<boolean>(`!!${post(AGENT)}`), 20_000);
  await sleep(1200);
  const landed = await page.run<{ hash: string; focused: string; top: number; tab: string }>(`({ hash: location.hash, focused: ${post(AGENT)}.dataset.focused, top: ${post(AGENT)}.getBoundingClientRect().top, tab: ${store("channel")}.tab })`);
  check("a copied link lands on the channel with the post in view and tinted, and the hash goes", landed.tab === "messages" && landed.focused === "true" && landed.top > 0 && landed.top < HEIGHT && landed.hash === "", JSON.stringify(landed));
  await sleep(3000);
  check("the tint fades after a moment", (await page.run<string>(`${post(AGENT)}.dataset.focused`)) === "false");
  await page.send("Page.navigate", { url: `${server.url}/manifest.webmanifest` });
  await sleep(300);
  await page.send("Page.navigate", { url: `${server.url}/#/channel/${SLUG}/${RAISE}` });
  const isBack = await until(() => page.run<boolean>(`!!${post(RAISE)}`), 20_000);
  await sleep(1200);
  const fresh = isBack ? await page.run<string>(`${post(RAISE)}.dataset.raise`) : "not found";
  check("a fresh load keeps a read post's red away", fresh === "none", fresh);
  check("the page raised no error while all of it ran", errors.length === 0, errors.join(" | "));
} finally {
  cdp.close();
  chrome.stop();
  await server.close();
}
Report.finish();
