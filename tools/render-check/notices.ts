import { execFile } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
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
    page.run(`(() => { const el = ${element}; if (!el) return undefined; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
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
  const cliEnv = { ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(CLAUDE|SIDECAR|NITRO|NOTES_)/.test(key))), CLAUDE_CONFIG_DIR: server.config, NOTES_ARTIFACTS: join(server.home, "artifacts") };
  const cli = (args: string[]): Promise<{ ok: boolean; out: string }> =>
    run(join(server.root, "bin", "sidecar"), args, { env: cliEnv, timeout: 30_000 }).then(
      ({ stdout }) => ({ ok: true, out: stdout.trim().slice(0, 200) }),
      (error: unknown) => ({ ok: false, out: String(error).slice(0, 300) }),
    );
  const away: Point = { x: 400, y: 500 };
  const stepTwo: Point = { x: WIDTH - 20, y: 100 };
  const stepOne: Point = { x: WIDTH - 60, y: 100 };

  await page.send("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: HEIGHT, deviceScaleFactor: 2, mobile: false });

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
    check(`${theme}: no emoji bar is on a card until a click has stuck the stack`, await page.run<boolean>(`!document.querySelector('[data-region="notice-card"] [role="toolbar"]')`));
    await shoot(`zone-${theme}`);
    await move(away, 200);
    check(`${theme}: leaving the zone slides the stack away again`, await isSight("away", 4000), await sight());
    await move(stepTwo, 60);
    await move(away, 450);
    check(`${theme}: a cursor that stays under 150 ms wakes nothing`, (await sight()) === "away", await sight());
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
    await page.run(`${stackStore}.hear({ data: { slug: ${JSON.stringify(SLUG)}, title: 'Conversation', post: ${JSON.stringify(fresh)}, from: ${JSON.stringify(JAGO)}, text: 'x' }, at: new Date().toISOString() })`);
    check(`${theme}: a new raise brings the stack out with itself in front`, (await isSight("out")) && (await front())?.id === `raise:${fresh}`, JSON.stringify(await seen()));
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
    check(`${theme}: a reaction keeps the card for 3 seconds with your pill and a 3 second bar`, (await ids()).includes(reacting) && (await page.run<boolean>(`!!${pillOf()}`)) && (await bar())?.duration === 3000, `${await page.run<boolean>(`!!${pillOf()}`)} ${JSON.stringify(await bar())}`);
    await shoot(`pill-${theme}`);
    await pressUntil(pillOf(), () => page.run<boolean>(`!${pillOf()}`));
    check(`${theme}: a click on the pill takes the reaction back and the raise stays`, await until(async () => (await ids()).includes(reacting) && (await page.run<boolean>(`!${pillOf()}`)), 6000), JSON.stringify(await ids()));
    await pressUntil(quick, async () => (await page.run<boolean>(`!!${pillOf()}`)) || !(await ids()).includes(reacting));
    check(`${theme}: after its 3 seconds a reacted card goes away and the raise is answered`, await until(async () => !(await ids()).includes(reacting) && !(await page.run<boolean>(`${pinia}.get('notices').raises.some((row) => row.id === 'raise:${reacting.slice(6)}')`)), 8000), JSON.stringify(await ids()));
    await click(away);

    const escalated = await cli(["task", SLUG, "escalate", `Which red, ${theme}?`, "--options", "Crimson,Rose"]);
    await page.run(`${pinia}.get('notices').load()`);
    check(`${theme}: an escalation becomes a card in front, 198 tall, ending on its own-words row`, escalated.ok && (await until(() => page.run<boolean>(`!!${cardOf("escalation")}`), 10_000)) && (await front())?.kind === "escalation" && (await page.run<boolean>(`(() => { const card = ${cardOf("escalation")}; return card.offsetHeight === 198 && card.querySelector('.tag').textContent.trim() === 'Escalation' && !!card.querySelector('input[placeholder="Or answer in your own words…"]'); })()`)), escalated.out);
    await shoot(`escalation-${theme}`);
    await sleep(700);
    if (round === 0) await pressUntil(buttonIn(cardOf("escalation"), "Crimson"), () => page.run<boolean>(`!${cardOf("escalation")}`));
    else await page.run(`(() => { const input = ${cardOf("escalation")}.querySelector('input'); input.value = 'Rose, but darker'; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); })()`);
    check(`${theme}: an answer from the card closes it and settles the escalation`, (await until(() => page.run<boolean>(`!${cardOf("escalation")}`), 10_000)) && (await until(async () => ((await (await fetch(`${server.loopback}/api/notices`)).json()) as { asks: unknown[] }).asks.length === 0, 10_000)), "");

    const colour = round === 0 ? ["Red", "Blue"] : ["Moss", "Plum"];
    const question = `Which colour first, ${theme}?`;
    const woken = wakes("question", colour[0] ?? "");
    model.callNext({ name: "AskUserQuestion", input: { questions: [{ question, header: "Colour", options: colour.map((label) => ({ label, description: `The ${label} one` })) }] } });
    await asker.say("ask me one");
    check(`${theme}: a real AskUserQuestion becomes a card, in front of the mentions, with the stack out and no bar`, (await until(() => page.run<boolean>(`!!${cardOf("question")}`), 30_000)) && (await front())?.kind === "question" && (await sight()) === "out" && (await page.run<boolean>(`!${cardOf("question")}.querySelector('.drain')`)), JSON.stringify(await seen()));
    const sleepy = await woken;
    check(`${theme}: its buttons are asleep when it lands and awake 400 ms later`, sleepy.first && !sleepy.later, JSON.stringify(sleepy));
    check(`${theme}: it is 198 tall, has the Open icon and the X, and ends on the free text row`, await page.run<boolean>(`(() => { const card = ${cardOf("question")}; const rows = card.querySelector('.foot').children; const last = rows[rows.length - 1]; return card.offsetHeight === 198 && !!card.querySelector('[data-corner="open"]') && !!card.querySelector('[data-corner="close"]') && !!last.querySelector('input[placeholder="Other, type your own answer"]'); })()`));
    await shoot(`question-${theme}`);
    await page.go(`/c/${asker.key}`);
    check(`${theme}: it never shows for the conversation in view`, await until(() => page.run<boolean>(`!${cardOf("question")}`), 10_000));
    await page.go(`/c/${VIEWER}`);
    check(`${theme}: and it is back when you look elsewhere`, await until(() => page.run<boolean>(`!!${cardOf("question")}`), 10_000));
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
      return { landed, asleep: await asleep };
    })();
    const permission = await page.run<{ tag: string; text: string; hasRow: boolean; hasRead: boolean; height: number }>(`(() => { const card = ${cardOf("permission")}; return { tag: card.querySelector('.tag').textContent.trim(), text: card.querySelector('.text').textContent.replace(card.querySelector('.tag').textContent, '').replace(/\\s+/g, ' ').trim(), hasRow: !!card.querySelector('.other'), hasRead: !!card.querySelector('.read'), height: card.offsetHeight }; })()`);
    check(`${theme}: a real Bash prompt becomes a card with the tool and its real command, and no free text row`, loud.landed && permission.tag === "Bash" && permission.text.startsWith(`mkdir -p allowed-${theme} # part-0-part-1`) && !permission.hasRow && permission.height === 168, JSON.stringify(permission));
    check(`${theme}: a command that does not fit has Read all, and Allow once sleeps while No stays live`, permission.hasRead && loud.asleep.first && loud.asleep.later && (await page.run<boolean>(`!${buttonIn(cardOf("permission"), "No")}.disabled`)), JSON.stringify(loud));
    await shoot(`permission-${theme}`);
    await pressUntil(`${cardOf("permission")}.querySelector('.read')`, () => page.run<boolean>(`!!${cardOf("permission")}.querySelector('.full')`));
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
    await until(async () => (await sight()) === "away", 8000);

    const method = round === 0 ? "Claude account" : "Console";
    await fetch(`${server.loopback}/api/logins/${asker.key}`, { method: "POST" });
    const asleepLogin = wakes("login", method);
    check(`${theme}: a conversation stopped for want of a login becomes one card, 168 tall, with Claude account and Console and no Open icon`, (await until(() => page.run<boolean>(`!!${cardOf("login")}`), 15_000)) && (await front())?.kind === "login" && (await page.run<boolean>(`(() => { const card = ${cardOf("login")}; return card.offsetHeight === 168 && [...card.querySelectorAll('.choices button')].map((one) => one.textContent.trim()).join('|') === 'Claude account|Console' && !card.querySelector('[data-corner="open"]') && card.querySelector('.name').textContent.trim() === 'Claude Code'; })()`)), JSON.stringify(await seen()));
    check(`${theme}: its buttons are asleep when it lands too`, (await asleepLogin).first && !(await asleepLogin).later);
    await shoot(`login-${theme}`);
    await pressUntil(buttonIn(cardOf("login"), method), () => page.run<boolean>(`${cardOf("login")}.querySelector('[role="status"]')?.textContent.includes('Finish in your browser') ?? false`));
    check(`${theme}: pressing ${method} starts the sign-in and the card waits on the browser with no buttons`, (await page.run<boolean>(`!${cardOf("login")}.querySelector('.choices') && ${cardOf("login")}.querySelector('[role="status"]').textContent.trim() === 'Finish in your browser. This goes when the login lands.'`)) && (await until(async () => existsSync(join(server.home, "opened")), 20_000)), "");
    await shoot(`login-wait-${theme}`);
    await fetch(`${server.loopback}/api/logins/${asker.key}`, { method: "DELETE" });
    check(`${theme}: once the conversation sends its ask again the card goes`, await until(() => page.run<boolean>(`!${cardOf("login")}`), 8000));
    await fetch(`${server.loopback}/api/account/logout`, { method: "POST" });

    const read = await page.run<string[]>(`${pinia}.get('notices').raises.map((row) => row.id)`);
    await page.run(`fetch('/api/notices/read', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ids: ${JSON.stringify(read)} }) })`);
    await sleep(500);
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
