import { appendFileSync, copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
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

interface Facts {
  pane: Box;
  root: Box;
  col: Box;
  shot: { box: Box; isCard: boolean };
  small: { box: Box; natural: number };
  svg: { box: Box; isDrawn: boolean };
  diagram?: Box;
  frames: { src: string; box: Box }[];
}

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
const JAGO = "c0ffee01";
const SLUG = "conv";
const HELD = 8;
const SCALE = 2;
const at = (second: number): string => new Date(Date.UTC(2026, 10, 2, 14, 0, second)).toISOString();

const server = await IsolatedServer.start();
const work = join(server.cwd, "work");
const uploads = join(server.config, "sidecar", "uploads", SLUG);
const channel = join(server.config, "sidecar", "channels", `${SLUG}.jsonl`);
for (const folder of [work, uploads, dirname(channel), join(server.home, "artifacts")]) mkdirSync(folder, { recursive: true });
writeFileSync(
  join(server.home, "artifacts", `${SLUG}.md`),
  `<!-- artifact\nslug:    ${SLUG}\ntitle:   Conversation\nkind:    permanent\nupdated: 2026-11-02\nproject: cela\nstate:   running\n-->\n# Conversation\n`,
);
copyFileSync(join(FIXTURES, "thread-page.html"), join(server.home, "artifacts", "thread-page.html"));
writeFileSync(join(uploads, "shot.png"), Png.gradient(1200, 700));
writeFileSync(join(uploads, "small.png"), Png.gradient(180, 100));
writeFileSync(
  join(work, "chart.svg"),
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 300" width="600" height="300"><rect width="600" height="300" fill="#fde68a"/><circle cx="300" cy="150" r="100" fill="#c2410c"/><script>document.title="ran"</script></svg>',
);
copyFileSync(join(FIXTURES, "thread-page.html"), join(work, "attached.html"));

server.add({ key: JAGO, name: "[Cela] IC conv jago-work" });
await fetch(`${server.loopback}/api/tasks/${SLUG}/channel`);
const catalogue = (await (await fetch(`${server.loopback}/api/artifacts`)).json()) as { slug: string; path: string }[];
const pagePath = catalogue.find((one) => one.slug === "thread-page")?.path ?? "";
const post = (entry: object): void => appendFileSync(channel, `${JSON.stringify({ kind: "post", mentions: { keys: [], outside: [] }, ...entry })}\n`);
const diagram = "```mermaid\nflowchart LR\n  A[short answer] --> B[video] --> C[a long label that needs width] --> D[and more width here] --> E[end of the line]\n```";
post({ id: "21dce13c", at: at(1), by: "YOU", text: `The pictures.\n\nAttached: ${join(uploads, "shot.png")}\nAttached: ${join(uploads, "small.png")}` });
post({
  id: "482b17d2",
  at: at(2),
  by: JAGO,
  thread: "21dce13c",
  text: `${pagePath}\n\n${diagram}\n\n\`${work}/chart.svg\`\n\nAttached: ${work}/chart.svg\nAttached: ${work}/attached.html`,
});

const chrome = await launchChrome(1280, 1000, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);

try {
  const page = await openPage(cdp);
  // A framed page has an opaque origin, so its document is read through its own target and never through contentDocument.
  const frameTargets = new Set<string>();
  cdp.on("Target.attachedToTarget", ({ sessionId, targetInfo }) => {
    if ((targetInfo as { type: string }).type === "iframe") frameTargets.add(sessionId as string);
  });
  await page.send("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
  const framedTexts = async (): Promise<{ url: string; text: string }[]> => {
    const read = [...frameTargets].map((id) =>
      cdp
        .send<{ result: { value: { url: string; text: string } } }>(
          "Runtime.evaluate",
          { expression: "({ url: location.href, text: document.body?.innerText.trim() ?? '' })", returnByValue: true },
          id,
        )
        .then(({ result }) => result.value)
        .catch(() => undefined),
    );
    return (await Promise.all(read)).filter((one) => !!one);
  };
  const store = (id: string): string =>
    `document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$pinia._s.get(${JSON.stringify(id)})`;
  const open = (urls: string[]): Promise<number> =>
    page.run(
      `(async () => { window.__held = ${JSON.stringify(urls)}.map((url) => new EventSource(url)); await new Promise((done) => setTimeout(done, 2500)); return window.__held.filter((one) => one.readyState === 1).length; })()`,
    );
  const hostOf = (origin: string, name: string): string => origin.replace("//sidecar.", `//${name}.sidecar.`);

  await page.send("Page.addScriptToEvaluateOnNewDocument", {
    source: "window.__streams = []; const Native = window.EventSource; window.EventSource = class extends Native { constructor(url, init) { super(url, init); window.__streams.push(String(url)); } };",
  });
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 2900, deviceScaleFactor: SCALE, mobile: false });
  await page.send("Page.navigate", { url: `${server.url}/manifest.webmanifest` });
  await sleep(300);
  await page.run(`localStorage.setItem('cela-theme', 'light')`);
  await page.send("Page.navigate", { url: `${server.url}/` });
  await until(() => page.run<boolean>(`!!document.querySelector('#__nuxt')?.__vue_app__?.config.globalProperties.$pinia`));
  await sleep(1500);

  const own = await page.run<string[]>("window.__streams");
  check(
    "the app's own streams each take a host name of their own",
    own.length >= 2 && own.every((url) => /^http:\/\/stream-[0-9a-f]{8}\.sidecar\.localhost:/.test(url)),
    own.join(" "),
  );
  const origin = await page.run<string>("location.origin");
  const crowded = await open(Array.from({ length: HELD }, (_, i) => `${hostOf(origin, "stream-shared")}/api/events/stream?hold=${i}`));
  check("streams that share one host starve past six", crowded === 6, `${crowded} open of ${HELD}`);
  await page.run("window.__held.forEach((one) => one.close())");
  const apart = await open(Array.from({ length: HELD }, (_, i) => `${hostOf(origin, `stream-held${i}`)}/api/events/stream?hold=${i}`));
  check(`${HELD} streams on a host each stay open`, apart === HELD, `${apart} open of ${HELD}`);

  await page.run("window.__held.forEach((one) => one.close())");
  const sharing = await open(Array.from({ length: 4 }, (_, i) => `${origin}/api/events/stream?hold=${i}`));
  check("four streams of other windows hold the page's own host", sharing === 4, `${sharing} open`);

  await page.run(`${store("task")}.show({ slug: ${JSON.stringify(SLUG)} })`);
  await sleep(1500);
  await page.run(`${store("channel")}.thread = '21dce13c'`);
  const stages = `[...document.querySelectorAll('[data-region="channel-thread"] [data-region="page-frame"]')]`;
  const first = await until(() => page.run<boolean>(`${stages}.some((one) => one.dataset.loaded === 'true')`), 15_000);
  check("a frame loads while other windows hold four connections of the page's host", first);
  const loaded = await until(() => page.run<boolean>(`${stages}.length === 2 && ${stages}.every((one) => one.dataset.loaded === 'true')`), 30_000);
  check("both frames load, the page's and the attached one", loaded);
  await page.run("window.__held.forEach((one) => one.close())");
  await sleep(2500);

  for (const theme of ["light", "dark"]) {
    await page.run(`document.documentElement.setAttribute('data-theme', '${theme}')`);
    await sleep(1200);
    const facts = await page.run<Facts | undefined>(`(() => {
      const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
      const [first, second] = document.querySelectorAll('[data-region="channel-thread"] article.post');
      if (!first || !second) return undefined;
      const imgOf = (post, needle) => [...post.querySelectorAll('img')].find((one) => one.getAttribute('src').includes(needle));
      const shot = imgOf(first, 'shot.png'); const small = imgOf(first, 'small.png'); const svg = imgOf(second, 'chart.svg');
      const drawn = second.querySelector('.diagram-host')?.shadowRoot?.querySelector('svg');
      const frames = [...second.querySelectorAll('figure.page-frame')].map((one) => { const frame = one.querySelector('iframe'); return { src: frame.getAttribute('src'), box: box(frame) }; });
      return { pane: box(document.querySelector('[data-region="channel-thread"] .log')), root: box(first.querySelector('.body')), col: box(second.querySelector('.body')),
        shot: { box: box(shot), isCard: !!shot.closest('figure') }, small: { box: box(small), natural: small.naturalWidth }, svg: { box: box(svg), isDrawn: svg.complete && svg.naturalWidth > 0 },
        diagram: drawn && box(drawn), frames };
    })()`);
    if (!facts) {
      check(`${theme}: the thread draws its two posts`, false);
      continue;
    }
    const { data } = await page.send<{ data: string }>("Page.captureScreenshot", { format: "png" });
    const pixels = Png.decode(Buffer.from(data, "base64"));
    const at2 = (x: number, y: number): string => pixels.at(Math.round(x * SCALE), Math.round(y * SCALE));
    const ground = at2(facts.pane.x + 2, facts.pane.y + 2);
    const paintOf = (box: Box): { ink: number; colors: number } => {
      const seen = new Map<string, number>();
      for (let y = box.y; y < box.y + box.h; y += 1)
        for (let x = box.x; x < box.x + box.w; x += 1) seen.set(at2(x, y), (seen.get(at2(x, y)) ?? 0) + 1);
      const total = [...seen.values()].reduce((sum, one) => sum + one, 0);
      return { ink: Math.round(((total - Math.max(...seen.values())) / total) * 1000) / 10, colors: seen.size };
    };
    const texts = await framedTexts();
    const textOf = (route: string): string => texts.find((one) => one.url.includes(route))?.text ?? "";
    const [catalogue, attached] = facts.frames;
    const [catalogueText, attachedText] = [textOf("/artifact/"), textOf("/files/raw/")];
    const edge = facts.shot.box;
    const right = facts.col.x + facts.col.w;

    console.log(`--- ${theme}, a column of ${Math.round(facts.col.w)}px`);
    check(`${theme}: a big picture draws at the column's width`, Math.abs(edge.w - facts.root.w) <= 2, `${Math.round(edge.w)} of ${Math.round(facts.root.w)}`);
    check(`${theme}: a small picture draws at its own size`, Math.abs(facts.small.box.w - facts.small.natural) <= 1, `${Math.round(facts.small.box.w)} of ${facts.small.natural}`);
    check(`${theme}: a picture has no card around it`, !facts.shot.isCard);
    check(`${theme}: the picture's last column of pixels is the picture, and the next is the ground`, at2(edge.x + edge.w - 3, edge.y + edge.h / 2) !== ground && at2(edge.x + edge.w + 6, edge.y + edge.h / 2) === ground);
    check(`${theme}: an svg draws inline at the column's width`, facts.svg.isDrawn && Math.abs(facts.svg.box.w - facts.col.w) <= 2, `${Math.round(facts.svg.box.w)} of ${Math.round(facts.col.w)}`);
    check(`${theme}: the diagram's right edge is inside the column`, !!facts.diagram && facts.diagram.x + facts.diagram.w <= right + 0.5, facts.diagram ? `${Math.round(facts.diagram.x + facts.diagram.w)} of ${Math.round(right)}` : "no svg");
    if (facts.diagram) check(`${theme}: nothing of the diagram paints past the column`, at2(right + 4, facts.diagram.y + facts.diagram.h / 2) === ground);
    check(`${theme}: the catalogue page's document holds its text`, catalogueText.startsWith("Thread page heading"), `${catalogueText.length} chars`);
    check(`${theme}: the attached page's document holds its text`, attachedText.startsWith("Thread page heading"), `${attachedText.length} chars`);
    for (const [name, frame] of [["catalogue", catalogue], ["attached", attached]] as const)
      if (frame) check(`${theme}: the ${name} frame paints text pixels`, paintOf(frame.box).colors > 8, JSON.stringify(paintOf(frame.box)));
    if (process.env.THREAD_SHOTS) {
      const top = Math.max(0, facts.root.y - 70);
      const clip = { x: facts.pane.x - 20, y: top, width: 440, height: 2900 - top, scale: 1 };
      const shot = await page.send<{ data: string }>("Page.captureScreenshot", { format: "png", clip });
      writeFileSync(join(process.env.THREAD_SHOTS, `thread-${theme}.png`), Buffer.from(shot.data, "base64"));
    }
  }
  check("a script inside an svg never runs", !(await page.run<boolean>("document.title === 'ran'")));

  const dialog = `document.querySelector('[role="dialog"][aria-label="Diagram"]')`;
  const column = await page.run<number>(`document.querySelectorAll('[data-region="channel-thread"] article.post')[1].querySelector('.body').getBoundingClientRect().width`);
  await page.run(`(() => { const open = document.querySelectorAll('[data-region="channel-thread"] article.post')[1].querySelector('button.open'); open.focus(); open.click(); })()`);
  await sleep(600);
  const larger = await page.run<{ w: number; isInside: boolean } | undefined>(
    `(() => { const svg = ${dialog}?.querySelector('.diagram-host')?.shadowRoot?.querySelector('svg'); if (!svg) return undefined; const r = svg.getBoundingClientRect(); return { w: r.width, isInside: r.right <= innerWidth }; })()`,
  );
  check("a click opens the diagram larger than the column, inside the window", !!larger && larger.w > column * 2 && larger.isInside, larger ? `${Math.round(larger.w)} against a column of ${Math.round(column)}` : "no dialog");
  for (const type of ["keyDown", "keyUp"]) await page.send("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await sleep(600);
  check("Esc closes the larger diagram and leaves the thread open", !(await page.run<boolean>(`!!${dialog}`)) && (await page.run<boolean>(`!!document.querySelector('[data-region="channel-thread"]')`)));
} finally {
  cdp.close();
  chrome.stop();
  await server.close();
  rmSync(work, { recursive: true, force: true });
}
Report.finish();
