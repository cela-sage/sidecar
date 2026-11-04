import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { dirname, join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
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

interface Pill {
  emoji: string;
  count: number;
  own: boolean;
  box: Box;
}

interface Posted {
  id: string;
  reactions?: { emoji: string; by: string[] }[];
}

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SLUG = "conv";
const [JAGO, MARA] = ["c0ffee01", "c0ffee02"];
const [ROOM, RAISE, TAKE, FILL] = ["a1a1a1a1", "b2b2b2b2", "d3d3d3d3", "e4e4e4e4"];
const [ONE, FLAP, SWAP, OOPS, EYES] = ["c1c1c1c1", "c2c2c2c2", "c3c3c3c3", "c4c4c4c4", "c5c5c5c5"];
const SCALE = 2;
const at = (second: number): string => new Date(Date.UTC(2026, 10, 2, 14, 0, second)).toISOString();
const sessionOf = (key: string): string => `${key}-0000-4000-8000-000000000000`;
const rgb = (pixel: string): number[] => pixel.split(",").map(Number);
const isViolet = ([r = 0, g = 0, b = 0]: number[]): boolean => r > g && b > g && b >= r;
const luminance = ([r = 0, g = 0, b = 0]: number[]): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;

const server = await IsolatedServer.start();
const channel = join(server.config, "sidecar", "channels", `${SLUG}.jsonl`);
mkdirSync(dirname(channel), { recursive: true });
mkdirSync(join(server.home, "artifacts"), { recursive: true });
writeFileSync(
  join(server.home, "artifacts", `${SLUG}.md`),
  `<!-- artifact\nslug:    ${SLUG}\ntitle:   Conversation\nkind:    permanent\nupdated: 2026-11-02\nproject: cela\nstate:   running\n-->\n# Conversation\n`,
);
server.add({ key: JAGO, name: "[Cela] IC conv jago-work" });
server.add({ key: MARA, name: "[Cela] IC conv mara-rows" });
const sessions = join(server.config, "sessions");
const inbox: string[] = [];
const socket = join(server.home, "mara.sock");
const listener = createServer((connection) => connection.on("data", (chunk) => inbox.push(String(chunk))));
await new Promise<void>((ready) => listener.listen(socket, ready));
const registered = join(sessions, `${server.pidOf(MARA)}.json`);
writeFileSync(registered, JSON.stringify({ ...JSON.parse(readFileSync(registered, "utf8")), messagingSocketPath: socket }));
writeFileSync(join(sessions, `${server.pidOf(MARA)}.token.key`), "t");
const received = (): string[] => inbox.map((raw) => (JSON.parse(raw.split("\n")[1] ?? "{}") as { message?: { content?: string } }).message?.content ?? "");
const joined = (await (await fetch(`${server.loopback}/api/tasks/${SLUG}/channel`)).json()) as {
  members: { key: string; agent?: { name: string } }[];
};
const nameOf = (key: string): string => joined.members.find((one) => one.key === key)?.agent?.name ?? key;

const line = (entry: object): void => appendFileSync(channel, `${JSON.stringify({ mentions: { keys: [], outside: [] }, ...entry })}\n`);
line({ kind: "post", id: ROOM, at: at(1), by: JAGO, text: "The row menu is ready for review, and the keys follow tomorrow." });
line({ kind: "post", id: RAISE, at: at(2), by: JAGO, text: "@boss Ship the row menu today?", mentions: { keys: [], outside: [], boss: true } });
line({ kind: "post", id: TAKE, at: at(3), by: MARA, text: "Who takes the empty state?" });
line({ kind: "post", id: FILL, at: at(5), by: JAGO, text: "A long thread about the empty states." });
for (const [index, id] of [ONE, FLAP, SWAP, OOPS, EYES].entries())
  line({ kind: "post", id, at: at(6 + index), by: MARA, text: `@boss Ship step ${index + 1} today?`, mentions: { keys: [], outside: [], boss: true } });
for (let n = 0; n < 24; n++)
  line({ kind: "post", id: `f${String(n).padStart(7, "0")}`, at: at(10 + n), by: n % 2 ? MARA : JAGO, thread: FILL, text: `Reply ${n + 1}. The empty state shows a short line and one button, and the copy stays under two lines.` });
for (const [index, [post, by, emoji]] of [[ROOM, MARA, "👀"], [ROOM, "YOU", "👀"], [ROOM, MARA, "✅"], [ROOM, MARA, "❓"]].entries())
  line({ kind: "react", id: `0000000${index}`, at: at(4), post, by, emoji });

const cli = (key: string, ...args: string[]): string => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(CLAUDE|SIDECAR|NITRO|NOTES_)/.test(name)));
  return execFileSync(join(ROOT, "bin", "sidecar"), ["task", SLUG, ...args], {
    encoding: "utf8",
    env: { ...env, CLAUDE_CONFIG_DIR: server.config, CLAUDE_CODE_SESSION_ID: sessionOf(key), NOTES_ARTIFACTS: join(server.home, "artifacts"), SIDECAR_URL: server.loopback },
  }).trim();
};

const stored = async (post: string): Promise<Posted | undefined> => {
  const room = (await (await fetch(`${server.loopback}/api/tasks/${SLUG}/channel`)).json()) as {
    raised: string[];
    lines: (Posted & { kind: string })[];
  };
  return room.lines.find((one) => one.kind === "post" && one.id === post);
};
const raised = async (): Promise<string[]> =>
  ((await (await fetch(`${server.loopback}/api/tasks/${SLUG}/channel`)).json()) as { raised: string[] }).raised;

const chrome = await launchChrome(1280, 1000, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);

try {
  const page = await openPage(cdp);
  const errors: string[] = [];
  cdp.on("Runtime.exceptionThrown", ({ exceptionDetails }) => {
    const { text, exception } = exceptionDetails as { text: string; exception?: { description?: string } };
    errors.push((exception?.description ?? text).split("\n")[0] ?? text);
  });
  cdp.on("Runtime.consoleAPICalled", ({ type, args }) => {
    if (type === "error") errors.push(((args as { value?: string; description?: string }[])[0]?.value ?? (args as { description?: string }[])[0]?.description ?? "console.error").slice(0, 200));
  });
  const store = (id: string): string =>
    `document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$pinia._s.get(${JSON.stringify(id)})`;
  const pane = `document.querySelector('[data-region="channel-thread"]')`;
  const post = `${pane}.querySelector('article.post')`;
  const boxOf = (element: string): Promise<Box | undefined> =>
    page.run(`(() => { const el = ${element}; if (!el) return undefined; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`);
  const mouse = (type: string, box: Box): Promise<unknown> =>
    page.send("Input.dispatchMouseEvent", { type, x: box.x + box.w / 2, y: box.y + box.h / 2, button: type === "mouseMoved" ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1 });
  const hover = async (box: Box | undefined): Promise<void> => {
    if (box) await mouse("mouseMoved", box);
    await sleep(450);
  };
  const click = async (box: Box | undefined): Promise<void> => {
    await hover(box);
    if (!box) return;
    await mouse("mousePressed", box);
    await mouse("mouseReleased", box);
    await sleep(700);
  };
  const key = (name: string, code: number): Promise<unknown[]> =>
    Promise.all(["keyDown", "keyUp"].map((type) => page.send("Input.dispatchKeyEvent", { type, key: name, code: name, windowsVirtualKeyCode: code, ...(name === "Enter" && type === "keyDown" ? { text: "\r" } : {}) })));
  const pills = (): Promise<Pill[]> =>
    page.run(`[...${post}.querySelectorAll('.pill')].map((one) => { const r = one.getBoundingClientRect(); return { emoji: one.querySelector('.emoji').textContent, count: Number(one.querySelector('.count').textContent), own: one.dataset.own === 'true', box: { x: r.x, y: r.y, w: r.width, h: r.height } }; })`);
  const pillOf = async (emoji: string): Promise<Pill | undefined> => (await pills()).find((one) => one.emoji === emoji);
  const bar = `${post}.querySelector('[role="toolbar"]')`;
  const picker = `document.querySelector('[role="dialog"][aria-label="Emoji picker"]')`;
  const openThread = async (id: string): Promise<void> => {
    await page.run(`${store("channel")}.thread = ${JSON.stringify(id)}`);
    await until(() => page.run<boolean>(`!!${post}`));
    await sleep(600);
  };
  const addVia = async (word: string): Promise<void> => {
    await hover(await boxOf(post));
    await click(await boxOf(`${bar}.querySelector('[aria-label="Add reaction"]')`));
    await until(() => page.run<boolean>(`!!${picker}`));
    await page.send("Input.insertText", { text: word });
    await sleep(300);
    await key("Enter", 13);
    await sleep(900);
  };
  const shot = async (name: string, from: Box, height: number): Promise<void> => {
    if (!process.env.REACTION_SHOTS) return;
    const clip = { x: Math.max(0, from.x - 24), y: Math.max(0, from.y - 70), width: 440, height, scale: 1 };
    const { data } = await page.send<{ data: string }>("Page.captureScreenshot", { format: "png", clip });
    writeFileSync(join(process.env.REACTION_SHOTS, `${name}.png`), Buffer.from(data, "base64"));
  };
  const shootBoth = async (name: string): Promise<void> => {
    await mouse("mouseMoved", { x: 20, y: 20, w: 0, h: 0 });
    await sleep(500);
    const box = await boxOf(post);
    if (!box) return;
    for (const theme of ["light", "dark"]) {
      await page.run(`document.documentElement.setAttribute('data-theme', '${theme}')`);
      await sleep(600);
      await shot(`${name}-${theme}`, box, 260);
    }
    await page.run(`document.documentElement.setAttribute('data-theme', 'light')`);
    await sleep(300);
  };
  // A full-page capture drops the pointer's hover, so anything that shows on hover is read from a clip taken straight after it.
  const lens = async (clip: { x: number; y: number; width: number; height: number }): Promise<(x: number, y: number) => number[]> => {
    const { data } = await page.send<{ data: string }>("Page.captureScreenshot", { format: "png", clip: { ...clip, scale: 1 } });
    const decoded = Png.decode(Buffer.from(data, "base64"));
    return (x, y) => rgb(decoded.at(Math.round((x - clip.x) * SCALE), Math.round((y - clip.y) * SCALE)));
  };
  const colorOf = async (token: string): Promise<number[]> => {
    const css = await page.run<string>(`(() => { const probe = document.createElement('div'); probe.style.background = 'var(--${token})'; document.body.append(probe); const color = getComputedStyle(probe).backgroundColor; probe.remove(); return color; })()`);
    return (css.match(/\d+/g) ?? []).slice(0, 3).map(Number);
  };
  const pixels = async (): Promise<(x: number, y: number) => number[]> => {
    const { data } = await page.send<{ data: string }>("Page.captureScreenshot", { format: "png" });
    const decoded = Png.decode(Buffer.from(data, "base64"));
    return (x, y) => rgb(decoded.at(Math.round(x * SCALE), Math.round(y * SCALE)));
  };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 1000, deviceScaleFactor: SCALE, mobile: false });
  await page.send("Page.navigate", { url: `${server.url}/manifest.webmanifest` });
  await sleep(300);
  await page.run(`localStorage.setItem('cela-theme', 'light')`);
  await page.send("Page.navigate", { url: `${server.url}/` });
  await until(() => page.run<boolean>(`!!document.querySelector('#__nuxt')?.__vue_app__?.config.globalProperties.$pinia`));
  await sleep(1500);
  await page.run(`${store("task")}.show({ slug: ${JSON.stringify(SLUG)} })`);
  await sleep(1500);
  await openThread(ROOM);

  const paneBox = await boxOf(pane);
  const seeded = await pills();
  check(
    "the thread draws a count on each emoji, and yours as the pressed pill",
    seeded.map((one) => `${one.emoji}${one.count}${one.own ? "*" : ""}`).join(" ") === "👀2* ✅1 ❓1",
    seeded.map((one) => `${one.emoji}${one.count}${one.own ? "*" : ""}`).join(" "),
  );

  await hover(await boxOf(post));
  const labels = await page.run<string[]>(`[...${bar}.querySelectorAll('button')].map((one) => one.getAttribute('aria-label'))`);
  const barBox = await boxOf(bar);
  check("hovering a post shows the bar: three quick emoji, Add reaction and More actions", labels.join("|") === "React with :white_check_mark:|React with :eyes:|React with :+1:|Add reaction|More actions", labels.join("|"));
  check("a thread's bar has no Reply in thread", !labels.includes("Reply in thread"));
  check("the bar sits inside the thread pane", !!barBox && !!paneBox && barBox.x >= paneBox.x && barBox.x + barBox.w <= paneBox.x + paneBox.w + 0.5, JSON.stringify(barBox));

  await click((await pillOf("✅"))?.box);
  const added = await pillOf("✅");
  check("a click on a pill adds yours", added?.count === 2 && added.own, JSON.stringify(added));
  check("the server stored it as the user's", !!(await stored(ROOM))?.reactions?.find((one) => one.emoji === "✅")?.by.includes("YOU"));
  await click((await pillOf("✅"))?.box);
  const taken = await pillOf("✅");
  check("a second click takes it back", taken?.count === 1 && !taken.own, JSON.stringify(taken));

  await addVia("raising");
  const raisedHand = await pillOf("🙋");
  check("the picker finds 🙋 by a part of its name, and Enter reacts and closes it", raisedHand?.own === true && !(await page.run<boolean>(`!!${picker}`)), JSON.stringify(raisedHand));
  await hover(await boxOf(post));
  await click(await boxOf(`${bar}.querySelectorAll('button')[2]`));
  check("a quick 👍 from the bar adds it", (await pillOf("👍"))?.own === true);

  await hover(await boxOf(post));
  await click(await boxOf(`${bar}.querySelector('[aria-label="Add reaction"]')`));
  await until(() => page.run<boolean>(`!!${picker}`));
  const open = await page.run<{ box: Box; focused: boolean; tabs: number; title: string } | undefined>(
    `(() => { const el = ${picker}; if (!el) return undefined; const r = el.getBoundingClientRect(); return { box: { x: r.x, y: r.y, w: r.width, h: r.height }, focused: document.activeElement?.tagName === 'INPUT', tabs: el.querySelectorAll('[role="tab"]').length, title: el.querySelector('.title')?.textContent ?? '' }; })()`,
  );
  check("the picker opens inside the window with the search focused, eight tabs and Frequently used first", !!open && open.box.x >= 0 && open.box.y >= 0 && open.box.x + open.box.w <= 1280 && open.focused && open.tabs === 8 && open.title === "Frequently used", JSON.stringify(open));
  await hover(await boxOf(`${picker}.querySelectorAll('.cell')[1]`));
  const named = await page.run<{ cell: string; footer: string }>(`({ cell: ${picker}.querySelectorAll('.cell')[1].getAttribute('aria-label'), footer: ${picker}.querySelector('.code')?.textContent ?? '' })`);
  check("hovering a cell names its shortcode in the footer", named.cell.startsWith(":") && named.cell === named.footer, JSON.stringify(named));
  await key("Escape", 27);
  await sleep(400);
  check("Esc closes the picker and leaves the thread open", !(await page.run<boolean>(`!!${picker}`)) && (await page.run<boolean>(`!!${post}`)));

  for (const theme of ["light", "dark"]) {
    await page.run(`document.documentElement.setAttribute('data-theme', '${theme}')`);
    await sleep(900);
    console.log(`--- ${theme}, a pane of ${Math.round(paneBox?.w ?? 0)}px`);
    const postBox = await boxOf(post);
    const ground = await pixels();
    const pillsNow = await pills();
    const mine = pillsNow.find((one) => one.emoji === "👀");
    const other = pillsNow.find((one) => one.emoji === "❓");
    if (!mine || !other || !postBox) {
      check(`${theme}: the thread draws its pills`, false);
      continue;
    }
    const edge = (pill: Pill): number[] => ground(pill.box.x + 0.5, pill.box.y + pill.box.h / 2);
    check(`${theme}: your pill is violet at its border, and another's is not`, isViolet(edge(mine)) && !isViolet(edge(other)), `${edge(mine)} against ${edge(other)}`);

    await hover(await boxOf(post));
    check(`${theme}: the bar is drawn over the post's top edge`, (await page.run<number>(`Number(getComputedStyle(${bar}).opacity)`)) > 0.95);
    await shot(`bar-${theme}`, postBox, 420);

    await mouse("mouseMoved", { x: 20, y: 20, w: 0, h: 0 });
    await sleep(400);
    const restX = await page.run<number>(`${post}.querySelector('.body').getBoundingClientRect().x`);
    await hover(await boxOf(post));
    const over = await boxOf(post);
    const heldX = await page.run<number>(`${post}.querySelector('.body').getBoundingClientRect().x`);
    const onPill = (await pills()).find((one) => one.emoji === "❓");
    if (over && onPill) {
      const seen = await lens({ x: over.x - 12, y: over.y - 4, width: over.w + 24, height: over.h + 8 });
      const [sunken, raised] = [await colorOf("sunken"), await colorOf("raised")];
      const [tint, beside, under] = [seen(over.x + 3, over.y + over.h / 2), seen(over.x - 4, over.y + over.h / 2), seen(onPill.box.x + 4, onPill.box.y + onPill.box.h / 2)];
      check(`${theme}: the hovered post has its tint`, tint.join() === sunken.join() && beside.join() !== tint.join(), `${tint} against ${beside}, the tint is ${sunken}`);
      check(`${theme}: the pills sit on the raised colour while the post is tinted`, under.join() === raised.join(), `${under}, raised is ${raised}`);
      check(`${theme}: the text does not move when the tint comes`, Math.abs(heldX - restX) < 0.5, `${restX} to ${heldX}`);
    }

    const tipShown = async (): Promise<void> => {
      await hover(mine.box);
      await until(() => page.run<boolean>(`Number(getComputedStyle(${post}.querySelector('.pill-wrap:first-child .tip')).opacity) > 0.99`), 4000);
    };
    await tipShown();
    const tip = await page.run<{ text: string; box: Box } | undefined>(
      `(() => { const el = ${post}.querySelector('.pill-wrap:first-child .tip'); if (!el || getComputedStyle(el).visibility !== 'visible') return undefined; const r = el.getBoundingClientRect(); return { text: el.textContent.replace(/\\s+/g, ' ').trim(), box: { x: r.x, y: r.y, w: r.width, h: r.height } }; })()`,
    );
    check(`${theme}: the tooltip names who reacted and the shortcode`, tip?.text === `👀${nameOf(MARA)} and you (click to remove) reacted with :eyes:`, tip?.text);
    if (tip) {
      await tipShown();
      const lit = await lens({ x: tip.box.x - 4, y: tip.box.y - 4, width: tip.box.w + 40, height: tip.box.h + 8 });
      const middle = tip.box.y + tip.box.h / 2;
      const [left, right] = [lit(tip.box.x + 14, middle), lit(tip.box.x + tip.box.w - 14, middle)];
      const behind = lit(tip.box.x + tip.box.w + 24, middle);
      check(`${theme}: the tooltip is a solid bubble against the page, whole from its left edge to its right`, left.join() === right.join() && Math.abs(luminance(left) - luminance(behind)) > 90, `${left} and ${right} against ${behind}`);
      check(`${theme}: the tooltip stays inside the window`, tip.box.x >= 0 && tip.box.x + tip.box.w <= 1280 && tip.box.y >= 0, JSON.stringify(tip.box));
      await tipShown();
      await shot(`tooltip-${theme}`, postBox, 420);
    }

    await hover(await boxOf(post));
    await click(await boxOf(`${bar}.querySelector('[aria-label="Add reaction"]')`));
    await until(() => page.run<boolean>(`!!${picker}`));
    await sleep(400);
    const open2 = await boxOf(picker);
    check(`${theme}: the picker is drawn inside the window`, !!open2 && open2.x >= 0 && open2.y >= 0 && open2.x + open2.w <= 1280 && open2.y + open2.h <= 1000, JSON.stringify(open2));
    await hover(await boxOf(`${picker}.querySelectorAll('.cell')[0]`));
    await shot(`picker-${theme}`, { ...postBox, y: Math.min(postBox.y, open2?.y ?? postBox.y) }, 520);
    await key("Escape", 27);
    await sleep(400);
  }

  await openThread(FILL);
  for (const theme of ["light", "dark"]) {
    await page.run(`document.documentElement.setAttribute('data-theme', '${theme}')`);
    await sleep(700);
    await page.run(`${pane}.querySelector('.scroll').scrollTo(0, -100000)`);
    await sleep(500);
    const scroller = await boxOf(`${pane}.querySelector('.scroll')`);
    const isFull = await page.run<boolean>(`(() => { const s = ${pane}.querySelector('.scroll'); return s.scrollHeight > s.clientHeight + 200; })()`);
    await hover(await boxOf(post));
    const first = await boxOf(bar);
    check(`${theme}: the thread is filled to the top`, isFull);
    check(`${theme}: the whole bar of the first post is inside the scroller`, !!first && !!scroller && first.y >= scroller.y && first.x >= scroller.x && first.x + first.w <= scroller.x + scroller.w, `${JSON.stringify(first)} in ${JSON.stringify(scroller)}`);
  }

  await openThread(RAISE);
  const waiting = await page.run<{ raise: string; text: string }>(`({ raise: ${post}.dataset.raise, text: ${pane}.innerText })`);
  check("a raise waits with its tint alone: no Raised to you row, no buttons", waiting.raise === "waiting" && !/Raised to you|Answered by you/.test(waiting.text), waiting.raise);
  await shootBoth("raise-waiting");
  await addVia("tada");
  const cleared = await page.run<{ raise: string; text: string }>(`({ raise: ${post}.dataset.raise, text: ${pane}.innerText })`);
  check("any emoji clears a waiting raise at once, a 🎉 too, and it shows the user's pill with no 'You answered' line", !(await raised()).includes(RAISE) && cleared.raise === "answered" && (await pillOf("🎉"))?.own === true && !/Answered by you/.test(cleared.text));
  await shootBoth("raise-answered");
  await sleep(4000);
  await click((await pillOf("🎉"))?.box);
  check("a take-back after the note never opens the raise", !(await raised()).includes(RAISE) && (await page.run<string>(`${post}.dataset.raise`)) !== "waiting");

  const owner = (post: string, emoji: string, remove = false): Promise<Response> =>
    fetch(`${server.loopback}/api/tasks/${SLUG}/react`, { method: "POST", headers: { "content-type": "application/json", origin: server.loopback }, body: JSON.stringify({ post, emoji, ...(remove ? { remove } : {}) }) });
  const notesOn = (post: string): string[] => received().filter((one) => one.includes(`on your post ${post}`));
  const arrived = received().length;
  const began = Date.now();
  await Promise.all([owner(ONE, "👍"), owner(FLAP, "👍"), owner(SWAP, "✅"), owner(OOPS, "👍"), owner(EYES, "👀"), owner(TAKE, "👍")]);
  await sleep(600);
  await Promise.all([owner(SWAP, "❌"), owner(SWAP, "✅", true), owner(OOPS, "👍", true)]);
  const waitingNow = await raised();
  check("a reaction clears a waiting raise at once, a 👀 too, and a take-back inside the 3 seconds puts it back", [ONE, FLAP, SWAP, EYES].every((one) => !waitingNow.includes(one)) && waitingNow.includes(OOPS), waitingNow.join(" "));
  check("no note has gone before the 3 seconds", received().length === arrived, String(received().length - arrived));
  await sleep(Math.max(0, 5500 - (Date.now() - began)));
  await owner(ONE, "👍", true);
  const swapped = notesOn(SWAP);
  check("a 👍 sends one note after 3 seconds", notesOn(ONE).length === 1 && /👍 yes, on your post c1c1c1c1/.test(notesOn(ONE)[0] ?? ""), notesOn(ONE).length + " notes");
  check("a ✅ swapped to a ❌ inside 3 seconds sends one note, and it says no", swapped.length === 1 && /❌ no, on your post/.test(swapped[0] ?? "") && !/✅/.test(swapped[0] ?? ""), `${swapped.length} notes`);
  check("a 👀 sends its one note, with no yes or no", notesOn(EYES).length === 1 && /👀 on your post c5c5c5c5/.test(notesOn(EYES)[0] ?? ""), `${notesOn(EYES).length} notes`);
  check("a take-back inside the 3 seconds sends none", notesOn(OOPS).length === 0);
  check("a take-back after the note sends none and the raise stays clear", notesOn(ONE).length === 1 && !(await raised()).includes(ONE));
  await sleep(500);
  await owner(FLAP, "👍", true);
  await sleep(1500);
  await owner(FLAP, "👍");
  await sleep(2000);
  await owner(FLAP, "👍", true);
  await sleep(1500);
  await owner(FLAP, "👍");
  await sleep(3500);
  check("a 👍 off and on across 10 seconds sends one note, and the raise stays clear", notesOn(FLAP).length === 1 && !(await raised()).includes(FLAP), `${notesOn(FLAP).length} notes`);
  check("a 👍 on a post that mentions no one sends none", notesOn(TAKE).length === 0);
  const catchUp = cli(MARA, "channel", "--new");
  check("and it shows at the author's next read, once, apart from the notes that reached it", /👍 :\+1: on d3d3d3d3/.test(catchUp) && !/on c\dc\dc\dc\d/.test(catchUp) && !/on d3d3d3d3/.test(cli(MARA, "channel", "--new")), catchUp.split("\n").filter((one) => one.includes("d3d3d3d3")).join(" | "));

  const jagoWas = join(sessions, `${server.pidOf(JAGO)}.json`);
  server.stop(JAGO);
  await sleep(500);
  await owner(FILL, "👀");
  await sleep(3500);
  check("a reaction on a post that mentions no one leaves an offline author offline", !existsSync(jagoWas));
  server.add({ key: JAGO, name: "[Cela] IC conv jago-work" });
  await sleep(500);
  const offline = cli(JAGO, "channel", "--new");
  check("and it shows at the author's next read, once", /👀 :eyes: on e4e4e4e4/.test(offline) && !/on e4e4e4e4/.test(cli(JAGO, "channel", "--new")), offline.split("\n").filter((one) => one.includes("e4e4e4e4")).join(" | "));

  const taking = cli(JAGO, "react", TAKE, ":raising_hand:");
  const first = cli(MARA, "react", TAKE, "🙋");
  const again = cli(JAGO, "react", TAKE, ":raising_hand:");
  const removed = cli(JAGO, "react", TAKE, ":raising_hand:", "--remove");
  console.log(`${taking}\n${first}\n${again}\n${removed}`);
  check("a post is taken with 🙋 and the CLI says so", /^reacted 🙋 :raising_hand: to d3d3d3d3 in #conv$/.test(taking), taking);
  check("a second agent's 🙋 is told who took the post first", first.includes(`${nameOf(JAGO)} \`${JAGO}\` took it first`), first);
  check("a repeat changes nothing, and --remove takes yours back", /nothing changed/.test(again) && /took back/.test(removed), `${again} | ${removed}`);
  check("the page raised no error while all of it ran", errors.length === 0, errors.join(" | "));
} finally {
  cdp.close();
  chrome.stop();
  await server.close();
}
Report.finish();
