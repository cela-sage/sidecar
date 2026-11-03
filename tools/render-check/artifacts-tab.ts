import { spawnSync } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { Cdp } from "./cdp.ts";
import { launchChrome } from "./chrome.ts";
import { IsolatedServer } from "./isolated-server.ts";
import { openPage, Report, until } from "./live-page.ts";

const { check } = Report;

interface Point {
  x: number;
  y: number;
}

interface Row {
  title: string;
  kind: string;
  state: string;
  height: number;
}

interface Section {
  name: string;
  presence: string;
  color: string;
  rows: Row[];
}

const [JAGO, MARA, NELL] = ["c0ffee01", "c0ffee02", "c0ffee03"];
const SLUG = "conv";
const [WIDTH, HEIGHT] = [1280, 900];
const at = (second: number): string => new Date(Date.UTC(2026, 10, 2, 14, 0, second)).toISOString();
const stamped = (slug: string, title: string, minute: number): string =>
  `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>${title}</title>\n<!-- artifact\nslug:    ${slug}\ntitle:   ${title}\nupdated: 2026-11-02T14:${String(minute).padStart(2, "0")}:00.000Z\n-->\n</head>\n<body><h1>${title}</h1></body>\n</html>\n`;

const server = await IsolatedServer.start();
const artifacts = join(server.home, "artifacts");
const lists = join(server.config, "artifacts");
const channel = join(server.config, "sidecar", "channels", `${SLUG}.jsonl`);
for (const folder of [artifacts, lists, dirname(channel)]) mkdirSync(folder, { recursive: true });
writeFileSync(
  join(artifacts, `${SLUG}.md`),
  `<!-- artifact\nslug:    ${SLUG}\ntitle:   Conversation\nkind:    permanent\nupdated: 2026-11-02\nproject: cela\nstate:   running\n-->\n# Conversation\n`,
);
for (const [slug, title, minute] of [["jago-one", "Row menu order", 10], ["jago-two", "Tree shortcuts check", 20], ["mara-one", "Fold row review", 15]] as const)
  writeFileSync(join(artifacts, `${slug}.html`), stamped(slug, title, minute));
writeFileSync(join(lists, `session-${JAGO}`), "jago-one\njago-two\n");
writeFileSync(join(lists, `session-${MARA}`), "mara-one\n");

server.add({ key: JAGO, name: "[Cela] IC conv jago-work" });
server.add({ key: MARA, name: "[Cela] IC conv mara-rows" });
server.add({ key: NELL, name: "[Cela] IC conv nell-idle" });
const registered = join(server.config, "sessions", `${MARA}.json`);
writeFileSync(registered, JSON.stringify({ ...JSON.parse(readFileSync(registered, "utf8")), pid: spawnSync(process.execPath, ["-e", ""]).pid }));
await fetch(`${server.loopback}/api/tasks/${SLUG}/channel`);
const catalogue = (await (await fetch(`${server.loopback}/api/artifacts`)).json()) as { slug: string; path: string }[];
const pathOf = (slug: string): string => catalogue.find((one) => one.slug === slug)?.path ?? "";
const post = (entry: object): void => appendFileSync(channel, `${JSON.stringify({ kind: "post", mentions: { keys: [], outside: [] }, ...entry })}\n`);
post({ id: "21dce13c", at: at(1), by: JAGO, text: `The row menu order is up.\n\n${pathOf("jago-one")}` });
post({ id: "482b17d2", at: at(2), by: MARA, text: "Nothing to show yet." });
post({ id: "593c28e3", at: at(3), by: NELL, text: "Waiting on the others." });

const presenceOf = async (key: string): Promise<string | undefined> =>
  ((await (await fetch(`${server.loopback}/api/sessions`)).json()) as { key: string; presence: string }[]).find((one) => one.key === key)?.presence;
const isDead = await until(async () => (await presenceOf(MARA)) === "offline", 20_000);
check("the server reads the member with a dead process as offline", isDead, (await presenceOf(MARA)) ?? "no session");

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
  const centreOf = (element: string): Promise<Point | undefined> =>
    page.run(`(() => { const el = ${element}; if (!el) return undefined; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  const press = async (to: Point | undefined): Promise<void> => {
    if (!to) return;
    for (const type of ["mouseMoved", "mousePressed", "mouseReleased"])
      await page.send("Input.dispatchMouseEvent", { type, x: to.x, y: to.y, button: type === "mouseMoved" ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1 });
    await sleep(600);
  };
  const escape = async (): Promise<void> => {
    for (const type of ["keyDown", "keyUp"]) await page.send("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await sleep(500);
  };
  const shoot = async (name: string): Promise<void> => {
    if (!process.env.ARTS_SHOTS) return;
    const { data } = await page.send<{ data: string }>("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(process.env.ARTS_SHOTS, `${name}.png`), Buffer.from(data, "base64"));
  };
  const sections = (): Promise<Section[]> =>
    page.run(`[...document.querySelectorAll('[data-region="channel-artifacts"] section.member')].map((one) => ({
      name: one.querySelector('.name').textContent.trim(), presence: one.dataset.presence, color: getComputedStyle(one.querySelector('.name')).color,
      rows: [...one.querySelectorAll('[data-region="channel-artifact"]')].map((row) => ({ title: row.querySelector('.title').textContent.trim(), kind: row.querySelector('.kind').textContent.trim(), state: (row.querySelector('.state') ?? row.querySelector('.posted')).textContent.trim(), height: row.getBoundingClientRect().height })) }))`);
  const overlay = `document.querySelector('[data-region="preview"]')`;

  await page.send("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: HEIGHT, deviceScaleFactor: 2, mobile: false });
  await page.send("Page.navigate", { url: `${server.url}/manifest.webmanifest` });
  await sleep(300);
  await page.run(`localStorage.setItem('cela-theme', 'light')`);
  await page.send("Page.navigate", { url: `${server.url}/` });
  await until(() => page.run<boolean>(`!!document.querySelector('#__nuxt')?.__vue_app__?.config.globalProperties.$pinia`));
  await sleep(1500);
  await page.run(`${store("task")}.show({ slug: ${JSON.stringify(SLUG)} })`);
  await until(() => page.run<boolean>(`document.querySelectorAll('article.post').length >= 3`));
  await sleep(1500);

  const tabs = await page.run<string[]>(`[...document.querySelectorAll('[data-region="channel-front"] [role="tab"]')].map((one) => one.textContent.replace(/\\s+/g, ' ').trim())`);
  check("a tab named Artifacts follows Document, with the count of what was built", tabs.join("|") === "Messages|DMs|Document|Artifacts3", tabs.join("|"));

  for (const theme of ["light", "dark"]) {
    await page.run(`document.documentElement.setAttribute('data-theme', '${theme}')`);
    await sleep(700);
    await press(await centreOf(`[...document.querySelectorAll('[data-region="channel-front"] [role="tab"]')].find((one) => one.textContent.includes('Artifacts'))`));
    await until(() => page.run<boolean>(`!!document.querySelector('[data-region="channel-artifacts"]')`));
    await until(() => page.run<boolean>(`[...document.querySelectorAll('[data-region="channel-artifacts"] iframe')].length >= 3`), 15_000);
    await sleep(1500);
    const read = await sections();
    const [first, second] = read;
    console.log(`--- ${theme}`);
    check(`${theme}: one section per member that built something, and none for the member that built nothing`, read.length === 2, read.map((one) => one.name).join(", "));
    check(`${theme}: the online member lists its two pages, newest first, in rows of 48px`, first?.rows.map((one) => one.title).join("|") === "Tree shortcuts check|Row menu order" && first.rows.every((one) => one.height === 48), JSON.stringify(first?.rows));
    check(`${theme}: the offline member still lists what it built`, second?.presence === "offline" && second.rows.map((one) => one.title).join("|") === "Fold row review", JSON.stringify(second));
    check(`${theme}: and its name is greyed against the online one's`, !!first && !!second && first.color !== second.color, `${first?.color} against ${second?.color}`);
    check(`${theme}: each row has a Page chip, and says Posted only for the page a post names`, read.flatMap((one) => one.rows).every((one) => one.kind === "Page") && first?.rows.map((one) => one.state).join("|") === "Not posted|Posted" && second?.rows[0]?.state === "Not posted", JSON.stringify(read.flatMap((one) => one.rows.map((row) => row.state))));
    const header = await page.run<string>(`document.querySelector('[data-region="channel-artifacts"] .lede').textContent.replace(/\\s+/g, ' ').trim()`);
    check(`${theme}: the line above says how many were built and how many posted`, header === "What this channel's members built, posted or not · 3 built, 1 posted", header);
    check(`${theme}: the tab has no composer`, !(await page.run<boolean>(`!!document.querySelector('[data-region="channel-front"] textarea, [data-region="channel-front"] [contenteditable="true"]')`)));
    await shoot(`artifacts-${theme}`);

    await press(await centreOf(`document.querySelector('[data-region="channel-artifact"]')`));
    await until(() => page.run<boolean>(`${overlay}?.querySelector('[data-region="preview-page"]')?.dataset.loaded === 'true'`), 15_000);
    const opened = await page.run<{ kind: string; title: string; label: string; hasOpen: boolean } | undefined>(`(() => { const root = ${overlay}; if (!root) return undefined; return { kind: root.dataset.kind, title: root.querySelector('.name').textContent.trim(), label: root.querySelector('.by')?.textContent.trim() ?? '', hasOpen: !!root.querySelector('[data-region="preview-open"]') }; })()`);
    check(`${theme}: a row opens the same preview, named for the page, with who built it and an Open`, opened?.kind === "page" && opened.title === "Tree shortcuts check" && opened.hasOpen && opened.label.startsWith(first?.name ?? "?"), JSON.stringify(opened));
    await shoot(`artifacts-preview-${theme}`);
    await escape();
    check(`${theme}: Esc closes the preview and the Artifacts tab stays`, !(await page.run<boolean>(`!!${overlay}`)) && (await page.run<boolean>(`!!document.querySelector('[data-region="channel-artifacts"]')`)));

    await press(await centreOf(`document.querySelector('[data-region="channel-artifacts"] .posted')`));
    const went = await page.run<{ tab: string; focused: string | undefined; open: boolean }>(`({ tab: ${store("channel")}.tab, focused: document.querySelector('[data-region="channel-log"] [data-post="21dce13c"]')?.dataset.focused, open: !!${overlay} })`);
    check(`${theme}: Posted goes to the post in Messages, tints it, and opens no preview`, went.tab === "messages" && went.focused === "true" && !went.open, JSON.stringify(went));
  }
  check("the page raised no error while all of it ran", errors.length === 0, errors.join(" | "));
} finally {
  cdp.close();
  chrome.stop();
  await server.close();
  rmSync(artifacts, { recursive: true, force: true });
}
Report.finish();
