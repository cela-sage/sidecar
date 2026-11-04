import { execFile } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import { BgSession } from "./bg-session.ts";
import { Cdp } from "./cdp.ts";
import { launchChrome } from "./chrome.ts";
import { IsolatedServer } from "./isolated-server.ts";
import { openPage, Report, until } from "./live-page.ts";
import { StubModel } from "./stub-model.ts";

const { check } = Report;
const run = promisify(execFile);

interface Point {
  x: number;
  y: number;
}

interface Seen {
  id: string;
  kind: string;
  isFront: boolean;
  isApart: boolean;
  height: number;
}

interface Bar {
  running: string;
  playState: string;
  color: string;
  duration: number;
  easing: string;
}

const SLUG = "conv";
const [VIEWER, JAGO] = ["c0ffee01", "c0ffee02"];
const [WIDTH, HEIGHT] = [1280, 900];
const at = (second: number): string => new Date(Date.UTC(2026, 10, 2, 14, 0, second)).toISOString();
const rgb = (css: string): string => (css.match(/\d+/g) ?? []).slice(0, 3).join(",");
const PADDING = Array.from({ length: 50 }, (_, n) => `part-${n}`).join("-");
const longOf = (theme: string): string => `mkdir -p allowed-${theme} # ${PADDING}`;
const CROSS_SPEED = 0.8;
const DENSITY = 2;
const LONG_OPTIONS = [
  "Ship the tracing wrapper first and keep the evals harness behind a flag until the prompt registry has migrated every single project",
  "Hold the whole introduction until the dashboards have an owner and the prompt registry has finished migrating",
];

const model = await StubModel.start();
const server = await IsolatedServer.start({ modelUrl: model.url, mode: "default" });
const channel = join(server.config, "sidecar", "channels", `${SLUG}.jsonl`);
mkdirSync(dirname(channel), { recursive: true });
mkdirSync(join(server.home, "artifacts"), { recursive: true });
writeFileSync(
  join(server.home, "artifacts", `${SLUG}.md`),
  `<!-- artifact\nslug:    ${SLUG}\ntitle:   Conversation\nkind:    permanent\nupdated: 2026-11-02\nproject: cela\nstate:   running\n-->\n# Conversation\n`,
);
server.add({ key: VIEWER, name: "[Cela] IC conv viewer-work" });
server.add({ key: JAGO, name: "[Cela] IC conv jago-work" });
await fetch(`${server.loopback}/api/tasks/${SLUG}/channel`);
const raise = (id: string, second: number, text: string): void =>
  appendFileSync(channel, `${JSON.stringify({ kind: "post", id, at: at(second), by: JAGO, text, mentions: { keys: [], outside: [], boss: true } })}\n`);

const chrome = await launchChrome(WIDTH, HEIGHT, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);

try {
  const asker = await BgSession.start(server, "[Cela] IC conv asker-work");
  const page = await openPage(cdp);
  const errors: string[] = [];
  cdp.on("Runtime.exceptionThrown", ({ exceptionDetails }) => {
    const { text, exception } = exceptionDetails as { text: string; exception?: { description?: string } };
    errors.push((exception?.description ?? text).split("\n")[0] ?? text);
  });

  const pinia = `document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$pinia._s`;
  const stackStore = `${pinia}.get('noticeStack')`;
  const stackEl = `document.querySelector('[data-region="notice-stack"]')`;
  const frontCard = `document.querySelector('[data-region="notice-card"][data-front="true"]')`;
  const cardOf = (kind: string): string => `document.querySelector('[data-region="notice-card"][data-kind="${kind}"]')`;
  const sight = (): Promise<string> => page.run(`${stackEl}.dataset.sight`);
  const isSight = (want: string, ms = 3000): Promise<boolean> => until(async () => (await sight()) === want, ms);
  const seen = (): Promise<Seen[]> =>
    page.run(`[...document.querySelectorAll('[data-region="notice-card"]')].map((el) => ({ id: el.dataset.card, kind: el.dataset.kind, isFront: el.dataset.front === 'true', isApart: el.dataset.apart === 'true', height: Math.round(el.offsetHeight) }))`);
  const front = async (): Promise<Seen | undefined> => (await seen()).find((one) => one.isFront);
  const ids = (): Promise<string[]> => page.run(`${stackStore}.cards.map((one) => one.id)`);
  const centreOf = (element: string): Promise<Point | undefined> =>
    page.run(`new Promise((resolve) => { const end = performance.now() + 2000; let was = ''; let still = 0; const look = () => { const el = ${element}; if (!el) return resolve(undefined); const r = el.getBoundingClientRect(); const now = [r.x, r.y, r.width, r.height].map(Math.round).join(); still = now === was ? still + 1 : 0; was = now; if (still >= 6 || performance.now() > end) return resolve({ x: r.x + r.width / 2, y: r.y + r.height / 2 }); requestAnimationFrame(look); }; look(); })`);
  const hear = (post: string): Promise<unknown> =>
    page.run(`${stackStore}.hear({ data: { slug: ${JSON.stringify(SLUG)}, title: 'Conversation', post: ${JSON.stringify(post)}, from: ${JSON.stringify(JAGO)}, text: 'x' }, at: new Date().toISOString() })`);
  const buttonIn = (card: string, label: string): string =>
    `[...(${card})?.querySelectorAll('button') ?? []].find((one) => one.textContent.trim() === ${JSON.stringify(label)})`;
  const move = async (to: Point, wait = 120): Promise<void> => {
    await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: to.x, y: to.y, button: "none" });
    await sleep(wait);
  };
  const click = async (to: Point | undefined): Promise<void> => {
    if (!to) return;
    await move(to, 150);
    for (const type of ["mousePressed", "mouseReleased"])
      await page.send("Input.dispatchMouseEvent", { type, x: to.x, y: to.y, button: "left", clickCount: 1 });
    await sleep(500);
  };
  const pressUntil = async (element: string, done: () => Promise<boolean>): Promise<void> => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await click(await centreOf(element));
      if (await until(done, 1500)) return;
    }
  };
  const colorOf = async (token: string): Promise<string> =>
    rgb(await page.run<string>(`(() => { const probe = document.createElement('div'); probe.style.background = 'var(--${token})'; document.body.append(probe); const color = getComputedStyle(probe).backgroundColor; probe.remove(); return color; })()`));
  const bar = (): Promise<Bar | undefined> =>
    page.run(`(() => { const el = ${frontCard}?.querySelector('.drain'); if (!el) return undefined; const a = el.getAnimations()[0]; const t = a?.effect?.getTiming(); return { running: el.dataset.running, playState: a?.playState ?? '', color: getComputedStyle(el).backgroundColor, duration: Number(t?.duration ?? 0), easing: String(t?.easing ?? '') }; })()`);
  const shoot = async (name: string): Promise<void> => {
    if (!process.env.NOTICES_SHOTS) return;
    await sleep(500);
    const { data } = await page.send<{ data: string }>("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 } });
    writeFileSync(join(process.env.NOTICES_SHOTS, `${name}.png`), Buffer.from(data, "base64"));
  };
  const waitReady = async (): Promise<void> => {
    await until(() => page.run<boolean>(`!!document.querySelector('[data-region="notice-stack"]')`));
    await sleep(1800);
  };
  const load = async (theme: string): Promise<void> => {
    await page.send("Page.navigate", { url: `${server.url}/manifest.webmanifest` });
    await sleep(300);
    await page.run(`localStorage.setItem('cela-theme', '${theme}')`);
    const { hidden } = (await (await fetch(`${server.loopback}/api/notices`)).json()) as { hidden: string[] };
    if (hidden.length) await fetch(`${server.loopback}/api/notices/hidden`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids: hidden, hidden: false }) });
    await page.send("Page.navigate", { url: `${server.url}/c/${VIEWER}` });
    await waitReady();
  };
  const wakes = (kind: string, label: string): Promise<{ first: boolean; later: boolean }> =>
    page.run(`new Promise((resolve) => { const end = performance.now() + 25000; const find = () => [...(document.querySelector('[data-region="notice-card"][data-kind="${kind}"]')?.querySelectorAll('button') ?? [])].find((one) => one.textContent.trim() === ${JSON.stringify(label)}); const look = () => { const one = find(); if (!one) return performance.now() > end ? resolve({ first: false, later: false }) : requestAnimationFrame(look); const first = one.disabled; setTimeout(() => resolve({ first, later: find()?.disabled ?? true }), 650); }; look(); })`);
  const cliEnv = { ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(CLAUDE|SIDECAR|NITRO|NOTES_)/.test(key))), CLAUDE_CONFIG_DIR: server.config, NOTES_ARTIFACTS: join(server.home, "artifacts"), SIDECAR_URL: server.loopback };
  const cliAs = (key: string, args: string[]): Promise<{ ok: boolean; out: string }> =>
    run(join(server.root, "bin", "sidecar"), args, { env: { ...cliEnv, CLAUDE_CODE_SESSION_ID: `${key}-0000-4000-8000-000000000000` }, timeout: 30_000 }).then(
      ({ stdout }) => ({ ok: true, out: stdout.trim().slice(0, 200) }),
      (error: unknown) => ({ ok: false, out: String(error).slice(0, 300) }),
    );
  const out = async (): Promise<void> => {
    await move(away, 150);
    await move(stepTwo, 450);
    await isSight("out");
  };
  const markAllRead = async (): Promise<void> => {
    const read = await page.run<string[]>(`${pinia}.get('notices').raises.map((row) => row.id)`);
    await page.run(`fetch('/api/notices/read', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ids: ${JSON.stringify(read)} }) })`);
    await sleep(500);
  };
  const cross = async (from: Point, to: Point): Promise<number> => {
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const steps = Math.ceil(distance / 10);
    const sends = Array.from({ length: steps }, (_, at) => {
      const n = at + 1;
      const x = from.x + ((to.x - from.x) * n) / steps;
      const y = from.y + ((to.y - from.y) * n) / steps;
      return sleep((distance * n) / steps / CROSS_SPEED).then(() => page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "none" }));
    });
    await Promise.all(sends);
    const trail = await page.run<number[][]>(`window.__trail`);
    const [first, last] = [trail[0], trail.at(-1)];
    return first && last && last[0]! > first[0]! ? Math.hypot(last[1]! - first[1]!, last[2]! - first[2]!) / (last[0]! - first[0]!) : 0;
  };
  const record = (): Promise<unknown> =>
    page.run(`(() => { window.__sights = [${stackEl}.dataset.sight]; window.__trail = []; if (window.__watching) return; window.__watching = true; window.addEventListener('pointermove', (event) => window.__trail.push([event.timeStamp, event.clientX, event.clientY]), true); new MutationObserver(() => window.__sights.push(${stackEl}.dataset.sight)).observe(${stackEl}, { attributes: true, attributeFilter: ['data-sight'] }); })()`);
  const sightsOf = (): Promise<string[]> => page.run(`window.__sights`);
  const wheel = (at: Point, deltaX: number, deltaY: number, time: number): Promise<unknown> =>
    page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: at.x, y: at.y, deltaX: deltaX * DENSITY, deltaY: deltaY * DENSITY, timestamp: time / 1000 });
  const swipeWith = async (at: Point, deltas: number[], every: number, vertical = false): Promise<void> => {
    const began = Date.now();
    await Promise.all(deltas.map((delta, n) => sleep(n * every).then(() => wheel(at, vertical ? 0 : delta, vertical ? delta : 0, began + n * every))));
  };
  const drag = async (from: Point, dx: number): Promise<void> => {
    await move(from, 100);
    await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: from.x, y: from.y, button: "left", buttons: 1, clickCount: 1 });
    for (let n = 1; n <= 12; n += 1) {
      await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: from.x + (dx * n) / 12, y: from.y, button: "left", buttons: 1 });
      await sleep(16);
    }
    await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: from.x + dx, y: from.y, button: "left", buttons: 0, clickCount: 1 });
    await sleep(500);
  };
  const boxes = (): Promise<{ id: string; top: number; left: number; height: number; fade: number }[]> =>
    page.run(`[...document.querySelectorAll('[data-region="notice-card"]')].map((el) => { const r = el.getBoundingClientRect(); return { id: el.dataset.card, top: Math.round(r.top), left: Math.round(r.left), height: el.offsetHeight, fade: Number(getComputedStyle(el).opacity) }; })`);
  const away: Point = { x: 400, y: 500 };
  const resting: Point = { x: WIDTH - 200, y: 150 };
  const landing: Point = { x: WIDTH - 16 - 190, y: 120 };
  const stepTwo: Point = { x: WIDTH - 20, y: 100 };
  const stepOne: Point = { x: WIDTH - 60, y: 100 };

  await page.send("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: HEIGHT, deviceScaleFactor: DENSITY, mobile: false });

  for (const [round, theme] of (["light", "dark"] as const).entries()) {
    if (process.env.NOTICES_THEME && process.env.NOTICES_THEME !== theme) continue;
    console.log(`--- ${theme}`);
    const mine = (n: number): string => `${round === 0 ? "a" : "b"}000000${n}`;
    const base = round * 40;
    for (const n of [1, 2, 3, 4]) raise(mine(n), base + n, `@boss Ship step ${n} of the ${theme} round today?`);
    await load(theme);

    check(`${theme}: the stack rebuilds from the raises, three cards and a More for the fourth, all out of sight`, (await seen()).length === 3 && (await sight()) === "away" && (await page.run<string>(`${stackEl}.querySelector('.more')?.textContent.trim() ?? ''`)) === "1 more", `${(await seen()).length} ${await sight()}`);

    await move(away, 200);
    await move(stepOne, 450);
    check(`${theme}: step 1 (40 wide, left of the edge) brings out an edge of the stack`, await isSight("edge"), await sight());
    await shoot(`edge-${theme}`);
    await move(stepTwo, 450);
    check(`${theme}: step 2 brings out the whole stack, apart, 168 tall each`, (await isSight("out")) && (await seen()).every((one) => one.isApart && one.height === 168), JSON.stringify(await seen()));
    check(`${theme}: the emoji bar shows at once on the card under the cursor, with no click, and on no other card`, await until(() => page.run<boolean>(`(() => { const shown = [...document.querySelectorAll('[data-region="notice-card"] [role="toolbar"]')].filter((one) => getComputedStyle(one).opacity === '1'); return ${stackStore}.sticky === false && shown.length === 1 && shown[0].closest('[data-region="notice-card"]').matches(':hover'); })()`), 2000));
    await shoot(`zone-${theme}`);
    await move(away, 200);
    check(`${theme}: leaving the zone slides the stack away again`, await isSight("away", 4000), await sight());
    await move(stepTwo, 60);
    await move(away, 450);
    check(`${theme}: a cursor that stays under 150 ms wakes nothing`, (await sight()) === "away", await sight());

    await record();
    const fast = await cross({ x: WIDTH - 300, y: 100 }, { x: WIDTH - 1, y: 100 });
    await isSight("out", 4000);
    const whole = await sightsOf();
    check(`${theme}: a pointer crossing step 1 and step 2 at 800 px/s still shows the edge before the whole stack`, fast >= 0.7 && whole.includes("edge") && whole.indexOf("edge") < whole.indexOf("out") && whole.at(-1) === "out", `${whole.join(">")} at ${Math.round(fast * 1000)} px/s`);
    await move(away, 300);
    await isSight("away", 4000);
    await record();
    const side = await cross({ x: WIDTH - 300, y: 100 }, { x: WIDTH - 100, y: 100 });
    await isSight("edge", 3000);
    await sleep(500);
    check(`${theme}: resting 100 px from the right edge, 64 into step 1, brings out the edge and stops there`, side >= 0.7 && (await sight()) === "edge" && !(await sightsOf()).includes("out"), `${(await sightsOf()).join(">")} at ${Math.round(side * 1000)} px/s`);
    await move(away, 300);
    await isSight("away", 4000);
    await record();
    const below = await cross({ x: WIDTH - 60, y: 560 }, { x: WIDTH - 60, y: 264 });
    await isSight("edge", 3000);
    await sleep(500);
    check(`${theme}: coming up from below at 800 px/s into step 3 brings out the edge and stops there`, below >= 0.7 && (await sight()) === "edge" && !(await sightsOf()).includes("out"), `${(await sightsOf()).join(">")} at ${Math.round(below * 1000)} px/s`);
    await move(away, 300);
    await isSight("away", 4000);
    await page.run(`(() => { const probe = document.createElement('button'); probe.id = 'zone-probe'; probe.style.cssText = 'position:fixed;right:0;top:100px;width:40px;height:40px;z-index:99'; document.body.append(probe); })()`);
    await move(stepTwo, 600);
    check(`${theme}: a cursor on a control in the zone moves nothing`, (await sight()) === "away", await sight());
    await page.run(`document.getElementById('zone-probe').remove()`);

    await move(stepTwo, 450);
    await isSight("out");
    await pressUntil(`${stackEl}.querySelector('.more button')`, () => page.run<boolean>(`${stackEl}.querySelector('.cards').dataset.listed === 'true'`));
    await until(async () => (await seen()).length === 4, 3000);
    check(`${theme}: More opens the rest in a list`, (await page.run<boolean>(`${stackEl}.querySelector('.cards').dataset.listed === 'true'`)) && (await seen()).length === 4, JSON.stringify(await seen()));
    await shoot(`list-${theme}`);
    await click(away);
    await until(async () => (await seen()).length === 3, 3000);
    check(`${theme}: a press outside folds the list back to three`, (await seen()).length === 3 && (await page.run<boolean>(`${stackEl}.querySelector('.cards').dataset.listed === 'false'`)), JSON.stringify(await seen()));
    await isSight("away", 4000);

    const fresh = mine(5);
    raise(fresh, base + 30, `@boss The ${theme} round has one more question?`);
    await move(resting, 200);
    await hear(fresh);
    check(`${theme}: a new raise brings the stack out with itself in front`, (await isSight("out")) && (await front())?.id === `raise:${fresh}`, JSON.stringify(await seen()));
    await sleep(400);
    const underCursor = await bar();
    check(`${theme}: a card that lands under a resting cursor holds the bar with no move`, underCursor?.running === "false" && underCursor.playState === "paused", JSON.stringify(underCursor));
    await move(away, 300);
    const counting = await bar();
    check(`${theme}: the bar shrinks over a linear 5 seconds, in the violet that runs`, counting?.running === "true" && counting.duration === 5000 && counting.easing === "linear" && rgb(counting.color) === (await colorOf("primary")), JSON.stringify(counting));
    await shoot(`arrival-${theme}`);
    await move((await centreOf(frontCard)) ?? away, 300);
    const held = await bar();
    check(`${theme}: a hover holds the countdown, and the bar goes gray`, held?.running === "false" && held.playState === "paused" && rgb(held.color) === (await colorOf("border-strong")), JSON.stringify(held));
    await shoot(`held-${theme}`);
    await move(away, 300);
    const again = await bar();
    check(`${theme}: leaving gives the 5 seconds again, from full`, again?.running === "true" && again.playState === "running", JSON.stringify(again));

    await pressUntil(buttonIn(frontCard, "Reply"), async () => (await front())?.height === 212);
    check(`${theme}: Reply opens the field, 212 tall, and stops the bar`, (await front())?.height === 212 && (await bar())?.running === "false", `${JSON.stringify(await front())} ${JSON.stringify(await bar())}`);
    await shoot(`reply-${theme}`);
    await move(away, 900);
    check(`${theme}: an open reply holds the stack out even with the cursor gone`, (await sight()) === "out" && (await bar())?.running === "false", `${await sight()} ${JSON.stringify(await bar())}`);
    await click(away);
    await until(async () => (await front())?.height === 168, 3000);
    check(`${theme}: a press outside closes the reply and gives the 5 seconds again`, (await front())?.height === 168 && (await bar())?.running === "true", `${JSON.stringify(await front())} ${JSON.stringify(await bar())}`);
    check(`${theme}: when it runs out the stack slides away and every card is still in it`, (await isSight("away", 8000)) && (await ids()).length === 5, `${await sight()} ${(await ids()).length}`);

    await hear(fresh);
    await move(landing, 0);
    await sleep(250);
    const reached = await bar();
    check(`${theme}: a cursor that reaches a card in its first half second holds the bar`, reached?.running === "false" && reached.playState === "paused", JSON.stringify(reached));
    await move(away, 300);
    await isSight("away", 8000);

    await move(stepTwo, 450);
    await isSight("out");
    const gone = (await front())?.id ?? "";
    await pressUntil(`${frontCard}.querySelector('[data-corner="close"]')`, async () => !(await ids()).includes(gone));
    const onServer = (): Promise<string[]> => fetch(`${server.loopback}/api/notices`).then(async (res) => ((await res.json()) as { hidden: string[] }).hidden);
    check(`${theme}: X takes the card away and the server stores it`, !(await ids()).includes(gone) && (await until(async () => (await onServer()).includes(gone), 5000)), `${gone} ${JSON.stringify(await onServer())}`);
    await page.send("Page.reload");
    await waitReady();
    const waiting = await page.run<boolean>(`${pinia}.get('notices').raises.some((row) => row.id === ${JSON.stringify(gone)})`);
    check(`${theme}: a reload does not bring it back, and the raise still waits in the bell`, !(await ids()).includes(gone) && waiting, JSON.stringify(await ids()));
    const other = await openPage(cdp);
    await other.send("Page.navigate", { url: `${server.url}/c/${VIEWER}` });
    await until(() => other.run<boolean>(`!!document.querySelector('[data-region="notice-stack"]')`));
    await sleep(1800);
    const there = await other.run<string[]>(`${stackStore}.cards.map((one) => one.id)`);
    check(`${theme}: another window does not bring it back either`, there.length > 0 && !there.includes(gone), JSON.stringify(there));
    await cdp.send("Target.closeTarget", { targetId: other.targetId });

    await move(stepTwo, 450);
    await isSight("out");
    await click(await centreOf(frontCard));
    await move(away, 600);
    check(`${theme}: a click sticks the stack out after the cursor has gone`, (await sight()) === "out", await sight());
    await move((await centreOf(frontCard)) ?? away, 400);
    check(`${theme}: the emoji bar shows on a hovered card while stuck, with no Reply in thread and no More`, await page.run<boolean>(`(() => { const bar = document.querySelector('[data-region="notice-card"]:hover [role="toolbar"]'); return !!bar && getComputedStyle(bar).opacity === '1' && !bar.querySelector('[aria-label="Reply in thread"], [aria-label="More actions"]'); })()`));
    await shoot(`emoji-${theme}`);
    const reacting = (await front())?.id ?? "";
    const pillOf = (): string => `document.querySelector('[data-region="notice-card"][data-card="${reacting}"] .reactions button')`;
    const quick = `document.querySelector('[data-region="notice-card"]:hover [role="toolbar"] [aria-label^="React with"]')`;
    await pressUntil(quick, () => page.run<boolean>(`!!${pillOf()}`));
    const kept = await page.run<{ has: boolean; pill: boolean; duration: number; at?: Point }>(`(() => { const card = document.querySelector('[data-card="${reacting}"]'); const pill = card?.querySelector('.reactions button'); const r = pill?.getBoundingClientRect(); const a = card?.querySelector('.drain')?.getAnimations()[0]; return { has: !!card, pill: !!pill, duration: Number(a?.effect?.getTiming().duration ?? 0), at: r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : undefined }; })()`);
    await click(kept.at);
    check(`${theme}: a reaction keeps the card for 3 seconds with your pill and a 3 second bar`, kept.has && kept.pill && kept.duration === 3000, JSON.stringify(kept));
    await pressUntil(pillOf(), () => page.run<boolean>(`!${pillOf()}`));
    check(`${theme}: a click on the pill takes the reaction back and the raise stays`, await until(async () => (await ids()).includes(reacting) && (await page.run<boolean>(`!${pillOf()}`)), 6000), JSON.stringify(await ids()));
    await pressUntil(quick, async () => (await page.run<boolean>(`!!${pillOf()}`)) || !(await ids()).includes(reacting));
    await shoot(`pill-${theme}`);
    check(`${theme}: after its 3 seconds a reacted card goes away and the raise is answered`, await until(async () => !(await ids()).includes(reacting) && !(await page.run<boolean>(`${pinia}.get('notices').raises.some((row) => row.id === 'raise:${reacting.slice(6)}')`)), 8000), JSON.stringify(await ids()));
    await click(away);

    const escalated = await cliAs(JAGO, ["task", SLUG, "escalate", `Which red, ${theme}?`, "--options", "Crimson,Rose"]);
    check(`${theme}: an escalation becomes a card in front, 198 tall, ending on its own-words row, and its bar counts down`, escalated.ok && (await until(() => page.run<boolean>(`!!${cardOf("escalation")}`), 10_000)) && (await front())?.kind === "escalation" && (await page.run<boolean>(`(() => { const card = ${cardOf("escalation")}; return card.offsetHeight === 198 && card.querySelector('.tag').textContent.trim() === 'Escalation' && !!card.querySelector('input[placeholder="Or answer in your own words…"]'); })()`)) && (await bar())?.duration === 5000, escalated.out);
    await shoot(`escalation-${theme}`);
    check(`${theme}: when its 5 seconds run out the stack slides away, and the escalation still waits in the stack`, (await isSight("away", 9000)) && (await page.run<boolean>(`!!${cardOf("escalation")}`)), `${await sight()}`);
    await out();
    await sleep(700);
    if (round === 0) await pressUntil(buttonIn(cardOf("escalation"), "Crimson"), () => page.run<boolean>(`!${cardOf("escalation")}`));
    else await page.run(`(() => { const input = ${cardOf("escalation")}.querySelector('input'); input.value = 'Rose, but darker'; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); })()`);
    check(`${theme}: an answer from the card closes it and settles the escalation`, (await until(() => page.run<boolean>(`!${cardOf("escalation")}`), 10_000)) && (await until(async () => ((await (await fetch(`${server.loopback}/api/notices`)).json()) as { asks: unknown[] }).asks.length === 0, 10_000)), "");

    const colour = round === 0 ? ["Red", "Blue"] : ["Moss", "Plum"];
    const question = `Which colour first, ${theme}?`;
    await move(away, 300);
    const woken = wakes("question", colour[0] ?? "");
    model.callNext({ name: "AskUserQuestion", input: { questions: [{ question, header: "Colour", options: colour.map((label) => ({ label, description: `The ${label} one` })) }] } });
    await asker.say("ask me one");
    check(`${theme}: a real AskUserQuestion becomes a card, in front of the mentions, with the stack out and a bar that counts down`, (await until(() => page.run<boolean>(`!!${cardOf("question")}`), 30_000)) && (await front())?.kind === "question" && (await sight()) === "out" && (await bar())?.duration === 5000, JSON.stringify(await seen()));
    const sleepy = await woken;
    check(`${theme}: its buttons are asleep when it lands and awake 400 ms later`, sleepy.first && !sleepy.later, JSON.stringify(sleepy));
    check(`${theme}: it is 198 tall, has the Open icon and the X, and ends on the free text row`, await page.run<boolean>(`(() => { const card = ${cardOf("question")}; const rows = card.querySelector('.foot').children; const last = rows[rows.length - 1]; return card.offsetHeight === 198 && !!card.querySelector('[data-corner="open"]') && !!card.querySelector('[data-corner="close"]') && !!last.querySelector('input[placeholder="Other, type your own answer"]'); })()`));
    await shoot(`question-${theme}`);
    await page.go(`/c/${asker.key}`);
    check(`${theme}: it never shows for the conversation in view`, await until(() => page.run<boolean>(`!${cardOf("question")}`), 10_000));
    await page.go(`/c/${VIEWER}`);
    check(`${theme}: and it is back when you look elsewhere`, await until(() => page.run<boolean>(`!!${cardOf("question")}`), 10_000));
    check(`${theme}: it counts down, hides with the stack, and still waits in it`, (await isSight("away", 9000)) && (await page.run<boolean>(`!!${cardOf("question")}`)), await sight());
    await out();
    await sleep(700);
    if (round === 0) {
      await page.run(`(() => { const input = ${cardOf("question")}.querySelector('input'); input.value = 'teal, from my own words'; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); })()`);
    } else {
      await pressUntil(buttonIn(cardOf("question"), colour[0] ?? ""), () => page.run<boolean>(`!${cardOf("question")}`));
    }
    check(`${theme}: an answer from the card closes it`, await until(() => page.run<boolean>(`!${cardOf("question")}`), 20_000));
    check(`${theme}: and the model reads it`, await until(async () => asker.transcript().includes(round === 0 ? "teal, from my own words" : `=\\"${colour[0]}\\"`), 20_000));
    await until(async () => (await asker.status()) === "idle", 20_000);

    const loud = await (async () => {
      model.callNext({ name: "Bash", input: { command: longOf(theme), description: "Make a folder" } });
      const asleep = wakes("permission", "Allow once");
      await asker.say("run something long");
      const landed = await until(() => page.run<boolean>(`!!${cardOf("permission")}`), 30_000);
      await out();
      return { landed, asleep: await asleep };
    })();
    const permission = await page.run<{ tag: string; text: string; hasRow: boolean; hasRead: boolean; height: number }>(`(() => { const card = ${cardOf("permission")}; return { tag: card.querySelector('.tag').textContent.trim(), text: card.querySelector('.text').textContent.replace(card.querySelector('.tag').textContent, '').replace(/\\s+/g, ' ').trim(), hasRow: !!card.querySelector('.other'), hasRead: !!card.querySelector('.read'), height: card.offsetHeight }; })()`);
    check(`${theme}: a real Bash prompt becomes a card with the tool and its real command, and no free text row`, loud.landed && permission.tag === "Bash" && permission.text.startsWith(`mkdir -p allowed-${theme} # part-0-part-1`) && !permission.hasRow && permission.height === 168, JSON.stringify(permission));
    check(`${theme}: a command that does not fit has Read all, and Allow once sleeps while No stays live`, permission.hasRead && loud.asleep.first && loud.asleep.later && (await page.run<boolean>(`!${buttonIn(cardOf("permission"), "No")}.disabled`)), JSON.stringify(loud));
    await shoot(`permission-${theme}`);
    await pressUntil(`${cardOf("permission")}.querySelector('${round === 0 ? ".read" : ".text"}')`, () => page.run<boolean>(`!!${cardOf("permission")}.querySelector('.full')`));
    const full = await page.run<{ text: string; height: number; awake: boolean }>(`(() => { const card = ${cardOf("permission")}; return { text: card.querySelector('.full')?.textContent ?? '', height: card.offsetHeight, awake: !${buttonIn(cardOf("permission"), "Allow once")}.disabled }; })()`);
    check(`${theme}: Read all shows the whole command in a box that scrolls, 336 tall, and wakes Allow once`, full.text === longOf(theme) && full.height === 336 && full.awake, JSON.stringify({ ...full, text: full.text.length }));
    await shoot(`permission-full-${theme}`);
    if (round === 0) {
      await click(await centreOf(buttonIn(cardOf("permission"), "Allow once")));
      check(`${theme}: Allow once from the card lets the command run`, (await until(() => page.run<boolean>(`!${cardOf("permission")}`), 20_000)) && (await until(async () => existsSync(join(server.cwd, `allowed-${theme}`)), 30_000)), join(server.cwd, `allowed-${theme}`));
    } else {
      await sleep(700);
      await click(await centreOf(buttonIn(cardOf("permission"), "No")));
      check(`${theme}: No from the card stops it, and the agent hears it`, (await until(() => page.run<boolean>(`!${cardOf("permission")}`), 20_000)) && (await until(async () => asker.transcript().includes("Denied from the sidecar"), 30_000)) && !existsSync(join(server.cwd, `allowed-${theme}`)));
    }
    await until(async () => (await asker.status()) === "idle", 30_000);
    await click(away);
    check(`${theme}: answering from a card leaves no Open-only card behind, and the stack goes away`,await until(async () => (await sight()) === "away" && (await page.run<boolean>(`!document.querySelector('[data-kind="waits"]')`)), 15_000), JSON.stringify(await seen()));

    const method = round === 0 ? "Claude account" : "Console";
    await fetch(`${server.loopback}/api/logins/${asker.key}`, { method: "POST" });
    const asleepLogin = wakes("login", method);
    check(`${theme}: a conversation stopped for want of a login becomes one card, 168 tall, with Claude account and Console and no Open icon`, (await until(() => page.run<boolean>(`!!${cardOf("login")}`), 15_000)) && (await front())?.kind === "login" && (await page.run<boolean>(`(() => { const card = ${cardOf("login")}; return card.offsetHeight === 168 && [...card.querySelectorAll('.choices button')].map((one) => one.textContent.trim()).join('|') === 'Claude account|Console' && !card.querySelector('[data-corner="open"]') && card.querySelector('.name').textContent.trim() === 'Claude Code'; })()`)), JSON.stringify(await seen()));
    check(`${theme}: its buttons are asleep when it lands too`, (await asleepLogin).first && !(await asleepLogin).later);
    await out();
    await shoot(`login-${theme}`);
    await pressUntil(buttonIn(cardOf("login"), method), () => page.run<boolean>(`${cardOf("login")}.querySelector('[role="status"]')?.textContent.includes('Finish in your browser') ?? false`));
    check(`${theme}: pressing ${method} starts the sign-in and the card waits on the browser with no buttons`, (await page.run<boolean>(`!${cardOf("login")}.querySelector('.choices') && ${cardOf("login")}.querySelector('[role="status"]').textContent.trim() === 'Finish in your browser. This goes when the login lands.'`)) && (await until(async () => existsSync(join(server.home, "opened")), 20_000)), "");
    await shoot(`login-wait-${theme}`);
    await fetch(`${server.loopback}/api/logins/${asker.key}`, { method: "DELETE" });
    check(`${theme}: once the conversation sends its ask again the card goes`, await until(() => page.run<boolean>(`!${cardOf("login")}`), 8000));
    await fetch(`${server.loopback}/api/account/logout`, { method: "POST" });

    await markAllRead();

    await move(away, 300);
    const tag = `${theme}-owner`;
    const posts = (): { id: string; text?: string; thread?: string }[] =>
      readFileSync(channel, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line) as { id: string; text?: string; thread?: string });
    const raising = (n: number): string => `@boss ${tag} ${n}: the Langfuse introduction has three open questions, whether traces go to one shared project or one per service, whether the prompt registry migrates first, and who owns the dashboards once the pilot ends, so which one blocks the other two and what do you want to see on the first day`;
    const options = round === 0 ? [LONG_OPTIONS[0] ?? ""] : LONG_OPTIONS;
    const asking = `Should the Langfuse introduction ship the tracing wrapper before the evals harness, given that the prompt registry migration has not landed and the dashboards have no owner yet, and what do we tell the pilot team in the meantime about the traces they already send`;
    const [firstRaise, secondRaise] = [await cliAs(JAGO, ["task", SLUG, "post", raising(1)]), await cliAs(JAGO, ["task", SLUG, "post", raising(2)])];
    const decision = await cliAs(JAGO, ["task", SLUG, "escalate", asking, ...options.flatMap((one) => ["--options", one])]);
    check(`${theme}: two real @boss raises and a real escalation reach the stack through the server, the escalation in front with its bar counting`, firstRaise.ok && secondRaise.ok && decision.ok && (await until(async () => (await ids()).length === 3 && (await front())?.kind === "escalation", 15_000)) && (await sight()) === "out" && (await bar())?.duration === 5000, `${firstRaise.out} ${secondRaise.out} ${decision.out} ${JSON.stringify(await seen())}`);
    const face = await page.run<{ name: string; mark: string }>(`(() => { const card = ${cardOf("escalation")}; return { name: card.querySelector('.name').textContent.trim(), mark: card.querySelector('.top').firstElementChild.textContent.trim() }; })()`);
    check(`${theme}: the escalation shows its agent's face and name, never the "[" of a raw conversation title`, face.name.length > 0 && !face.name.startsWith("[") && !face.mark.startsWith("["), JSON.stringify(face));
    await shoot(`owner-arrival-${theme}`);
    check(`${theme}: with nobody hovering, the 5 seconds run out and the whole stack slides away, every card still in it and in the bell`, (await isSight("away", 9000)) && (await ids()).length === 3 && (await page.run<number>(`${pinia}.get('notices').open.length`)) === 3, `${await sight()} ${(await ids()).length}`);
    await out();
    check(`${theme}: the zone brings all three back, apart, with no click`, (await sight()) === "out" && (await seen()).length === 3 && (await seen()).every((one) => one.isApart) && (await page.run<boolean>(`${stackStore}.sticky === false`)), JSON.stringify(await seen()));
    await shoot(`owner-zone-${theme}`);

    const cut = await page.run<{ problems: string[]; fadedText: number; fadedOption: number }>(`(() => { const problems = []; const masked = (el) => { const style = getComputedStyle(el); return (style.maskImage || style.webkitMaskImage || 'none') !== 'none'; }; for (const card of document.querySelectorAll('[data-region="notice-card"]')) { const kind = card.dataset.kind; const box = card.getBoundingClientRect(); const text = card.querySelector('.text'); if (text.scrollHeight > text.clientHeight + 1 && !(text.dataset.clipped === 'true' && masked(text))) problems.push(kind + ': text cut with no fade'); for (const label of card.querySelectorAll('.choice .label')) if (label.scrollWidth > label.clientWidth + 1 && !(label.dataset.clipped === 'true' && masked(label))) problems.push(kind + ': option cut with no fade'); const inner = card.querySelector('.inner'); if (inner.scrollHeight > inner.clientHeight + 1) problems.push(kind + ': content taller than the card'); for (const part of card.querySelectorAll('.foot > *, .acts, .reply')) { const r = part.getBoundingClientRect(); if (r.bottom > box.bottom + 1 || r.right > box.right + 1 || r.left < box.left - 1) problems.push(kind + ': ' + part.className + ' outside the card'); } } return { problems, fadedText: document.querySelectorAll('.text[data-clipped="true"]').length, fadedOption: document.querySelectorAll('.label[data-clipped="true"]').length }; })()`);
    check(`${theme}: long text and long options fade at the edge, nothing runs out of its card, and the fades are really there`, cut.problems.length === 0 && cut.fadedText >= 3 && cut.fadedOption === options.length, JSON.stringify(cut));

    const mentions = (await seen()).filter((one) => one.kind === "mention").map((one) => one.id);
    const hovers: unknown[] = [];
    for (const id of mentions) {
      const card = `document.querySelector('[data-card="${id}"]')`;
      await move((await centreOf(card)) ?? away, 400);
      hovers.push(await page.run(`(() => { const card = ${card}; const bar = card?.querySelector('[role="toolbar"]'); if (!bar) return { shown: false, hits: 0 }; const r = bar.getBoundingClientRect(); const spots = [[r.left + 6, r.top + r.height / 2], [r.left + r.width / 2, r.top + r.height / 2], [r.right - 6, r.top + r.height / 2], [r.left + r.width / 2, r.top + 3]]; return { shown: getComputedStyle(bar).opacity === '1', hits: spots.filter(([x, y]) => bar.contains(document.elementFromPoint(x, y))).length, sticky: ${stackStore}.sticky }; })()`));
    }
    check(`${theme}: hovering each mention shows its emoji bar at once, with no click, above every card and clipped by none`, hovers.length === 2 && hovers.every((one) => (one as { shown: boolean; hits: number; sticky: boolean }).shown && (one as { hits: number }).hits === 4 && (one as { sticky: boolean }).sticky === false), JSON.stringify(hovers));
    await shoot(`owner-emoji-${theme}`);

    const [replyA, replyB] = [mentions[0] ?? "", mentions[1] ?? ""];
    const cardById = (id: string): string => `document.querySelector('[data-card="${id}"]')`;
    const replyField = `document.querySelector('[data-region="notice-reply"] input')`;
    const png = `new Promise((resolve) => { const canvas = document.createElement('canvas'); canvas.width = 16; canvas.height = 16; const context = canvas.getContext('2d'); context.fillStyle = '#7c3aed'; context.fillRect(0, 0, 16, 16); canvas.toBlob((blob) => resolve(new File([blob], 'screenshot.png', { type: 'image/png' })), 'image/png'); })`;
    const pasteInto = (input: string): Promise<unknown> =>
      page.run(`(async () => { const data = new DataTransfer(); data.items.add(await ${png}); const target = ${input}; target.focus(); target.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })); })()`);
    const typeInto = (input: string, words: string): Promise<unknown> =>
      page.run(`(() => { const input = ${input}; input.value = ${JSON.stringify(words)}; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); })()`);

    await pressUntil(buttonIn(cardById(replyA), "Reply"), () => page.run<boolean>(`${stackStore}.replying === ${JSON.stringify(replyA)}`));
    await pasteInto(replyField);
    const pending = await until(() => page.run<boolean>(`${stackStore}.files.length === 1 && !${stackStore}.isPending`), 10_000);
    const stored = (await page.run<string[]>(`${stackStore}.files.map((one) => one.path)`))[0] ?? "";
    check(`${theme}: a screenshot pasted into the reply field is saved and shows as a thumbnail in the field`, pending && existsSync(stored) && (await page.run<boolean>(`!!document.querySelector('[data-region="notice-reply"] .chips img.thumb')`)), stored);
    await shoot(`owner-paste-${theme}`);
    await typeInto(replyField, `${tag} looks good`);
    const sent = await until(async () => posts().some((one) => one.text?.includes(`${tag} looks good`)), 10_000);
    const reply = posts().find((one) => one.text?.includes(`${tag} looks good`));
    check(`${theme}: the reply reaches the thread with the screenshot's path on an Attached line, and the file is on disk`, sent && reply?.thread === replyA.replace("raise:", "") && reply.text?.includes(`Attached: ${stored}`) === true, JSON.stringify(reply));

    await pressUntil(buttonIn(cardById(replyB), "Reply"), () => page.run<boolean>(`${stackStore}.replying === ${JSON.stringify(replyB)}`));
    await click(await centreOf(replyField));
    check(`${theme}: a press inside the reply keeps it open`, await page.run<boolean>(`${stackStore}.replying === ${JSON.stringify(replyB)}`));
    await click(await centreOf(`${cardOf("escalation")}.querySelector('.name')`));
    check(`${theme}: a press on another card closes the reply`, await until(() => page.run<boolean>(`${stackStore}.replying === undefined`), 3000));
    await pressUntil(buttonIn(cardById(replyB), "Reply"), () => page.run<boolean>(`${stackStore}.replying === ${JSON.stringify(replyB)}`));
    await click(away);
    check(`${theme}: a press outside the stack closes the reply and its field`, (await until(() => page.run<boolean>(`${stackStore}.replying === undefined`), 3000)) && (await until(() => page.run<boolean>(`!document.querySelector('[data-region="notice-reply"]')`), 3000)), JSON.stringify(await seen()));

    await out();
    const own = `${cardOf("escalation")}.querySelector('input[placeholder="Or answer in your own words…"]')`;
    await move((await centreOf(cardOf("escalation"))) ?? away, 300);
    await pasteInto(own);
    check(`${theme}: a screenshot pasted into the escalation's own-words row shows as a thumbnail there`, await until(() => page.run<boolean>(`!!${cardOf("escalation")}.querySelector('.other .chips img.thumb')`), 10_000));
    await typeInto(own, `${tag} go with the first`);
    const decided = await until(async () => (await run("grep", ["-rl", `${tag} go with the first`, server.config, join(server.home, "artifacts")]).catch(() => ({ stdout: "" }))).stdout.trim().length > 0, 10_000);
    const files = decided ? (await run("grep", ["-rl", `${tag} go with the first`, server.config, join(server.home, "artifacts")])).stdout.trim().split("\n") : [];
    const attached = files.map((file) => readFileSync(file, "utf8").match(/Attached: (\/[^\s"\\]+)/)?.[1]).find(Boolean);
    check(`${theme}: the decision reaches the task with the screenshot's path on an Attached line, and the file is on disk`, decided && !!attached && existsSync(attached), `${files.join(" ")} ${attached}`);
    check(`${theme}: and the escalation card closes`, await until(() => page.run<boolean>(`!${cardOf("escalation")}`), 10_000));
    await markAllRead();

    await move(away, 300);
    for (const n of [3, 4, 5]) await cliAs(JAGO, ["task", SLUG, "post", raising(n)]);
    await until(async () => (await ids()).length === 3, 15_000);
    await out();
    const [top = "", mid = "", low = ""] = (await seen()).map((one) => one.id);
    const textOf = (id: string): string => `${cardById(id)}.querySelector('.text')`;
    const boxOf = async (id: string): Promise<{ top: number; left: number; height: number; fade: number }> => (await boxes()).find((one) => one.id === id) ?? { top: -1, left: -1, height: -1, fade: -1 };
    const settled = async (id: string): Promise<void> => {
      await centreOf(cardById(id));
    };
    const hoverOn = async (id: string): Promise<Point> => {
      await out();
      await settled(id);
      const at = (await centreOf(cardById(id))) ?? away;
      await move(at, 300);
      return at;
    };

    const before = await boxes();
    await click(await centreOf(textOf(mid)));
    await until(async () => (await boxOf(mid)).height > 170, 3000);
    await settled(low);
    const after = await boxes();
    const grew = (await boxOf(mid)).height - 168;
    const shown = await page.run<{ open: string; full: number; seen: number; room: number }>(`(() => { const text = ${textOf(mid)}; return { open: text.dataset.open, full: text.scrollHeight, seen: text.clientHeight, room: ${stackStore}.layout.height }; })()`);
    const find = (list: typeof before, id: string) => list.find((one) => one.id === id);
    check(`${theme}: a click on a card's long text opens all of it, the card grows and the others make room`, grew > 19 && shown.open === "true" && shown.full <= shown.seen + 1 && Math.abs((find(after, low)?.top ?? 0) - (find(before, low)?.top ?? 0) - grew) <= 2 && find(after, top)?.top === find(before, top)?.top, `${grew} ${JSON.stringify(shown)} ${JSON.stringify({ before, after })}`);
    await shoot(`expanded-${theme}`);
    await move(away, 900);
    check(`${theme}: an open card holds the stack out and the countdown stopped, with the cursor gone`, (await sight()) === "out" && (await page.run<boolean>(`${stackStore}.isCounting === false`)), `${await sight()}`);
    await click(await centreOf(textOf(mid)));
    await until(async () => (await boxOf(mid)).height === 168, 3000);
    check(`${theme}: a second click folds it back`, (await boxOf(mid)).height === 168 && (await page.run<boolean>(`Object.keys(${stackStore}.expanded).length === 0`)), JSON.stringify(await boxOf(mid)));

    await click(await centreOf(textOf(mid)));
    await until(async () => (await boxOf(mid)).height > 170, 3000);
    const words = (await centreOf(textOf(mid))) ?? away;
    await drag({ x: words.x - 120, y: words.y }, 200);
    const selected = await page.run<{ text: string; open: boolean }>(`({ text: String(getSelection()), open: !!${stackStore}.expanded[${JSON.stringify(mid)}] })`);
    check(`${theme}: in an open card a drag selects text and neither moves the card nor folds it`, selected.text.length > 0 && selected.open && (await boxOf(mid)).left === before.find((one) => one.id === mid)?.left, JSON.stringify(selected));
    await click(away);
    check(`${theme}: a press outside folds it`, await until(async () => (await boxOf(mid)).height === 168, 3000));

    const rest = await hoverOn(mid);
    const home = await boxOf(mid);
    const watching = (ms: number): Promise<{ most: number; least: number; fade: number }> =>
      page.run(`new Promise((resolve) => { const el = ${cardById(mid)}; const home = el.getBoundingClientRect().left; const end = performance.now() + ${ms}; let most = 0; let least = 0; let fade = 1; const look = () => { const shift = el.getBoundingClientRect().left - home; most = Math.max(most, shift); least = Math.min(least, shift); fade = Math.min(fade, Number(getComputedStyle(el).opacity)); if (performance.now() < end) requestAnimationFrame(look); else resolve({ most, least, fade }); }; look(); })`);
    const [slow] = await Promise.all([watching(900), swipeWith(rest, Array.from({ length: 24 }, () => -1), 16)]);
    check(`${theme}: a slow swipe moves the card with the finger, and the card fades with the distance`, slow.most >= 15 && slow.most <= 30 && slow.fade < 1 && slow.fade > 0.8, JSON.stringify(slow));
    const backHome = (): Promise<boolean> => until(async () => (await boxOf(mid)).left === home.left, 5000);
    await backHome();
    check(`${theme}: letting go early slides it back, and it stays`, (await boxOf(mid)).left === home.left && (await ids()).includes(mid), JSON.stringify(await boxOf(mid)));
    await shoot(`swipe-${theme}`);
    const [pulled] = await Promise.all([watching(700), swipeWith(rest, Array.from({ length: 20 }, () => 10), 16)]);
    await backHome();
    check(`${theme}: pulling left drags with friction and never takes the card`, pulled.least < -15 && pulled.least > -55 && (await boxOf(mid)).left === home.left && (await ids()).includes(mid), JSON.stringify(pulled));
    const [still] = await Promise.all([watching(500), swipeWith(rest, [60, 60, 60], 16, true)]);
    check(`${theme}: a vertical scroll over a card does not move it`, Math.abs(still.most) < 1 && Math.abs(still.least) < 1 && (await ids()).includes(mid), JSON.stringify(still));

    await swipeWith(rest, [-20, -20, -20], 8);
    check(`${theme}: a flick takes the card, as the X does, and the server stores it`, (await until(async () => !(await ids()).includes(mid), 4000)) && (await until(async () => (await onServer()).includes(mid), 5000)), `${mid} ${JSON.stringify(await onServer())}`);
    await settled(low);
    check(`${theme}: the others close the gap, and the raise still waits in the bell`, (await until(async () => (await boxOf(low)).top === home.top, 3000)) && (await page.run<boolean>(`${pinia}.get('notices').raises.some((row) => row.id === ${JSON.stringify(mid)})`)), JSON.stringify({ home, low: await boxOf(low) }));
    await shoot(`swiped-${theme}`);

    const far = await hoverOn(low);
    await page.run(`(() => { window.__wheels = []; if (window.__wheeling) return; window.__wheeling = true; addEventListener('wheel', () => window.__wheels.push(performance.now()), true); })()`);
    await swipeWith(far, Array.from({ length: 160 }, () => -1), 16);
    const taken = await until(async () => !(await ids()).includes(low), 10_000);
    const wheels = await page.run<number[]>(`window.__wheels`);
    const late = wheels.slice(1).filter((one, n) => one - wheels[n]! > 120).length;
    check(`${theme}: a slow swipe past 40% of the width takes the card without a flick`, taken &&(await until(async () => (await onServer()).includes(low), 5000)), `${wheels.length} wheel events, ${late} more than 120 ms after the one before, ${low} ${JSON.stringify(await onServer())}`);

    const stuck = await page.run<boolean>(`${stackStore}.sticky`);
    const grab = await hoverOn(top);
    await drag({ x: grab.x, y: grab.y }, 200);
    const swept = await until(async () => !(await ids()).includes(top), 4000);
    check(`${theme}: a drag on a folded card swipes it away, selects nothing, and leaves the stack as it was`, swept && (await page.run<string>(`String(getSelection())`)) === "" && (await page.run<boolean>(`${stackStore}.sticky`)) === stuck && (await until(async () => (await onServer()).includes(top), 5000)), `${top} ${stuck}`);
    check(`${theme}: with every card gone the stack goes away`, await isSight("away", 6000), await sight());
    await markAllRead();
  }
  check("the page raised no error while all of it ran", errors.length === 0, errors.join(" | "));
} catch (error) {
  check("the check ran to its end", false, String(error));
} finally {
  cdp.close();
  chrome.stop();
  await server.close();
  model.close();
}
Report.finish();
