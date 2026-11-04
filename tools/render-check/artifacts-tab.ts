import { appendFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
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
  poster: string;
  height: number;
  go: string;
}

interface Section {
  title: string;
  count: string;
  rows: Row[];
}

const [JAGO, MARA, NELL, QUIET] = ["c0ffee01", "c0ffee02", "c0ffee03", "c0ffee04"];
const [SLUG, EMPTY] = ["conv", "quiet"];
const [WIDTH, HEIGHT] = [1280, 900];
const at = (second: number): string => new Date(Date.UTC(2026, 10, 2, 14, 0, second)).toISOString();
const stamped = (slug: string, title: string, minute: number): string =>
  `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>${title}</title>\n<!-- artifact\nslug:    ${slug}\ntitle:   ${title}\nupdated: 2026-11-02T14:${String(minute).padStart(2, "0")}:00.000Z\n-->\n</head>\n<body><h1>${title}</h1></body>\n</html>\n`;
const workstream = (slug: string, title: string): string =>
  `<!-- artifact\nslug:    ${slug}\ntitle:   ${title}\nkind:    permanent\nupdated: 2026-11-02\nproject: cela\nstate:   running\n-->\n# ${title}\n`;

const server = await IsolatedServer.start();
const artifacts = join(server.home, "artifacts");
const lists = join(server.config, "artifacts");
const channels = join(server.config, "sidecar", "channels");
const channel = join(channels, `${SLUG}.jsonl`);
for (const folder of [artifacts, lists, dirname(channel)]) mkdirSync(folder, { recursive: true });
writeFileSync(join(artifacts, `${SLUG}.md`), workstream(SLUG, "Conversation"));
writeFileSync(join(artifacts, `${EMPTY}.md`), workstream(EMPTY, "Quiet"));
for (const [slug, title, minute] of [["jago-one", "Row menu order", 10], ["jago-two", "Tree shortcuts check", 20], ["mara-one", "Fold row review", 15], ["quiet-one", "Nobody posted this", 5]] as const)
  writeFileSync(join(artifacts, `${slug}.html`), stamped(slug, title, minute));
writeFileSync(join(lists, `session-${JAGO}`), "jago-one\njago-two\n");
writeFileSync(join(lists, `session-${MARA}`), "mara-one\n");
writeFileSync(join(lists, `session-${QUIET}`), "quiet-one\n");

server.add({ key: JAGO, name: "[Cela] IC conv jago-work" });
server.add({ key: MARA, name: "[Cela] IC conv mara-rows" });
server.add({ key: NELL, name: "[Cela] IC conv nell-idle" });
server.add({ key: QUIET, name: "[Cela] IC quiet quiet-work" });
server.stop(MARA);
for (const slug of [SLUG, EMPTY]) await fetch(`${server.loopback}/api/tasks/${slug}/channel`);
const catalogue = (await (await fetch(`${server.loopback}/api/artifacts`)).json()) as { slug: string; path: string }[];
const pathOf = (slug: string): string => catalogue.find((one) => one.slug === slug)?.path ?? "";
const post = (entry: object): void => appendFileSync(channel, `${JSON.stringify({ kind: "post", mentions: { keys: [], outside: [] }, ...entry })}\n`);
post({ id: "21dce13c", at: at(1), by: JAGO, text: `The row menu order is up.\n\n${pathOf("jago-one")}` });
post({ id: "482b17d2", at: at(2), by: MARA, text: `The fold review is done.\n\n${pathOf("mara-one")}` });
post({ id: "593c28e3", at: at(3), by: NELL, text: "Waiting on the others." });
post({ id: "7d41e0c9", at: at(4), by: JAGO, text: `The row menu order once more.\n\n${pathOf("jago-one")}` });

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
  const hover = async (to: Point | undefined): Promise<void> => {
    if (!to) return;
    await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: to.x, y: to.y, button: "none", clickCount: 0 });
    await sleep(300);
  };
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
  const region = `document.querySelector('[data-region="channel-artifacts"]')`;
  const rows = `[...document.querySelectorAll('[data-region="channel-artifacts"] [data-region="channel-artifact"]')]`;
  const titles = (): Promise<string[]> => page.run(`${rows}.map((row) => row.querySelector('.title').textContent.trim())`);
  const sections = (): Promise<Section[]> =>
    page.run(`[...document.querySelectorAll('[data-region="channel-artifacts"] section.group')].map((one) => ({
      title: one.querySelector('.head-title').textContent.trim(), count: one.querySelector('.head-count').textContent.trim(),
      rows: [...one.querySelectorAll('[data-region="channel-artifact"]')].map((row) => ({ title: row.querySelector('.title').textContent.trim(), poster: row.querySelector('.name').textContent.trim(), height: row.getBoundingClientRect().height, go: getComputedStyle(row.querySelector('.go')).opacity })) }))`);
  const tabsOf = (): Promise<string[]> =>
    page.run(`[...document.querySelectorAll('[data-region="channel-front"] [role="tab"]')].map((one) => one.textContent.replace(/\\s+/g, ' ').trim())`);
  const nameOf = (key: string): Promise<string | undefined> => page.run(`${store("channel")}.cast.get(${JSON.stringify(key)})?.name`);
  const show = async (slug: string, ready: string): Promise<void> => {
    await page.run(`${store("task")}.show({ slug: ${JSON.stringify(slug)} })`);
    await until(() => page.run<boolean>(ready));
    await sleep(1500);
  };
  const overlay = `document.querySelector('[data-region="preview"]')`;

  await page.send("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: HEIGHT, deviceScaleFactor: 2, mobile: false });
  await page.send("Page.navigate", { url: `${server.url}/manifest.webmanifest` });
  await sleep(300);
  await page.run(`localStorage.setItem('cela-theme', 'light')`);
  await page.send("Page.navigate", { url: `${server.url}/` });
  await until(() => page.run<boolean>(`!!document.querySelector('#__nuxt')?.__vue_app__?.config.globalProperties.$pinia`));
  await sleep(1500);
  await show(SLUG, `document.querySelectorAll('article.post').length >= 4`);

  const [jago, mara] = [await nameOf(JAGO), await nameOf(MARA)];
  check("a tab named Artifacts follows Document, with the count of what was posted", (await tabsOf()).join("|") === "Messages|DMs|Document|Artifacts2", (await tabsOf()).join("|"));

  for (const theme of ["light", "dark"]) {
    await page.run(`document.documentElement.setAttribute('data-theme', '${theme}')`);
    await sleep(700);
    await press(await centreOf(`[...document.querySelectorAll('[data-region="channel-front"] [role="tab"]')].find((one) => one.textContent.includes('Artifacts'))`));
    await until(() => page.run<boolean>(`!!${region}`));
    await until(() => page.run<boolean>(`${region}.querySelectorAll('iframe').length >= 2`), 15_000);
    await sleep(1500);
    const [section, ...others] = await sections();
    const listed = await titles();
    console.log(`--- ${theme}`);
    check(`${theme}: a page that was built and never posted is not listed`, !listed.includes("Tree shortcuts check"), listed.join("|"));
    check(`${theme}: one Pages section with its count, and none for the plans nobody posted`, section?.title === "Pages" && section.count === "2" && others.length === 0, JSON.stringify([section?.title, section?.count, others.length]));
    check(`${theme}: it lists the two posted pages, the page posted twice once, newest post first, in rows of 48px`, section?.rows.map((one) => one.title).join("|") === "Row menu order|Fold row review" && section.rows.every((one) => one.height === 48), JSON.stringify(section?.rows));
    check(`${theme}: each row says who posted it, and a member that is offline still shows`, section?.rows.map((one) => one.poster).join("|") === `${jago}|${mara}`, `${section?.rows.map((one) => one.poster).join("|")} against ${jago}|${mara}`);
    const words = await page.run<string>(`${region}.textContent.replace(/\\s+/g, ' ')`);
    check(`${theme}: no word says posted or not posted, and no line counts what was built`, !/posted/i.test(words) && !(await page.run<boolean>(`!!${region}.querySelector('.lede, .state, .posted')`)), words);
    check(`${theme}: Go to post is out of sight until a row is hovered`, section?.rows.every((one) => one.go === "0") === true, JSON.stringify(section?.rows.map((one) => one.go)));
    check(`${theme}: the tab has no composer`, !(await page.run<boolean>(`!!document.querySelector('[data-region="channel-front"] textarea, [data-region="channel-front"] [contenteditable="true"]')`)));
    await hover(await centreOf(`${rows}[0]`));
    check(`${theme}: hovering a row shows its Go to post`, (await page.run<string>(`getComputedStyle(${rows}[0].querySelector('.go')).opacity`)) === "1");
    await shoot(`artifacts-${theme}`);

    await press(await centreOf(`${rows}[0]`));
    await until(() => page.run<boolean>(`${overlay}?.querySelector('[data-region="preview-page"]')?.dataset.loaded === 'true'`), 15_000);
    const opened = await page.run<{ kind: string; title: string; label: string; hasOpen: boolean; text: string } | undefined>(`(() => { const root = ${overlay}; if (!root) return undefined; return { kind: root.dataset.kind, title: root.querySelector('.name').textContent.trim(), label: root.querySelector('.by')?.textContent.trim() ?? '', hasOpen: !!root.querySelector('[data-region="preview-open"]'), text: root.textContent }; })()`);
    check(`${theme}: a row opens the same preview, named for the page, with who posted it and an Open, and no Not posted chip`, opened?.kind === "page" && opened.title === "Row menu order" && opened.hasOpen && opened.label.startsWith(`${jago} · `) && !/posted/i.test(opened.text), JSON.stringify(opened));
    await shoot(`artifacts-preview-${theme}`);
    await escape();
    check(`${theme}: Esc closes the preview and the Artifacts tab stays`, !(await page.run<boolean>(`!!${overlay}`)) && (await page.run<boolean>(`!!${region}`)));

    await press(await centreOf(`${rows}[0].querySelector('.go')`));
    const went = await page.run<{ tab: string; newest: string | undefined; oldest: string | undefined; open: boolean }>(`({ tab: ${store("channel")}.tab, newest: document.querySelector('[data-region="channel-log"] [data-post="7d41e0c9"]')?.dataset.focused, oldest: document.querySelector('[data-region="channel-log"] [data-post="21dce13c"]')?.dataset.focused, open: !!${overlay} })`);
    check(`${theme}: Go to post goes to the newest post that names the page, tints it, and opens no preview`, went.tab === "messages" && went.newest === "true" && went.oldest !== "true" && !went.open, JSON.stringify(went));
  }

  await page.run(`document.documentElement.setAttribute('data-theme', 'light')`);
  await show(EMPTY, `document.querySelector('[aria-label="#${EMPTY}"]') !== null`);
  check("a channel where the member built a page and posted nothing has no count on the tab", (await tabsOf()).join("|") === "Messages|DMs|Document|Artifacts", (await tabsOf()).join("|"));
  await press(await centreOf(`[...document.querySelectorAll('[data-region="channel-front"] [role="tab"]')].find((one) => one.textContent.includes('Artifacts'))`));
  await until(() => page.run<boolean>(`!!${region}`));
  await sleep(500);
  const said = await page.run<string[]>(`[...${region}.querySelectorAll('.empty-title, .empty-hint')].map((one) => one.textContent.trim())`);
  check("and its tab says nothing was posted yet, and lists nothing of what was built", said.join("|") === "Nothing was posted yet|A page or a plan named in a post lands here." && (await titles()).length === 0, said.join("|"));
  await shoot("artifacts-empty");
  check("the page raised no error while all of it ran", errors.length === 0, errors.join(" | "));
} finally {
  cdp.close();
  chrome.stop();
  await server.close();
  rmSync(artifacts, { recursive: true, force: true });
}
Report.finish();
