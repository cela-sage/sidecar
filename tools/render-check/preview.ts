import { appendFileSync, copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { Cdp } from "./cdp.ts";
import { launchChrome } from "./chrome.ts";
import { IsolatedServer } from "./isolated-server.ts";
import { openPage, Report, until, watchFrames } from "./live-page.ts";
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

interface Facts {
  kind: string;
  root: Box;
  picture?: Box;
  radius: string;
  shadow: string;
  label: string;
  card?: Box;
  hasOpen: boolean;
}

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
const JAGO = "c0ffee01";
const SLUG = "conv";
const [STREAM_YOU, STREAM_JAGO, THREAD_JAGO] = ["21dce13c", "482b17d2", "593c28e3"];
const SCALE = 2;
const [WIDTH, HEIGHT] = [1280, 900];
const CORNERS: Point[] = [
  { x: 3, y: 3 },
  { x: WIDTH - 4, y: 3 },
  { x: 3, y: HEIGHT - 4 },
  { x: WIDTH - 4, y: HEIGHT - 4 },
];
const at = (second: number): string => new Date(Date.UTC(2026, 10, 2, 14, 0, second)).toISOString();
const luminance = ([r = 0, g = 0, b = 0]: number[]): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const rgb = (pixel: string): number[] => pixel.split(",").map(Number);
const isFlat = (shadow: string): boolean =>
  shadow === "none" || [...shadow.matchAll(/rgba?\(([^)]*)\)/g)].every(([, parts]) => parts?.split(",").pop()?.trim() === "0");

const server = await IsolatedServer.start();
const work = join(server.cwd, "work");
const uploads = join(server.config, "sidecar", "uploads", SLUG);
const channel = join(server.config, "sidecar", "channels", `${SLUG}.jsonl`);
for (const folder of [work, uploads, dirname(channel), join(server.home, "artifacts")]) mkdirSync(folder, { recursive: true });
writeFileSync(
  join(server.home, "artifacts", `${SLUG}.md`),
  `<!-- artifact\nslug:    ${SLUG}\ntitle:   Conversation\nkind:    permanent\nupdated: 2026-11-02\nproject: cela\nstate:   running\n-->\n# Conversation\n`,
);
writeFileSync(join(uploads, "shot.png"), Png.gradient(1200, 700));
writeFileSync(join(work, "reply.png"), Png.gradient(900, 500));
writeFileSync(
  join(work, "chart.svg"),
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 300" width="600" height="300"><rect width="600" height="300" fill="#fde68a"/><circle cx="300" cy="150" r="100" fill="#c2410c"/></svg>',
);
copyFileSync(join(FIXTURES, "preview-page.html"), join(work, "tall.html"));

server.add({ key: JAGO, name: "[Cela] IC conv jago-work" });
await fetch(`${server.loopback}/api/tasks/${SLUG}/channel`);
const post = (entry: object): void => appendFileSync(channel, `${JSON.stringify({ kind: "post", mentions: { keys: [], outside: [] }, ...entry })}\n`);
const diagram = "```mermaid\nflowchart LR\n  A[short answer] --> B[video] --> C[a long label that needs width] --> D[end of the line]\n```";
post({ id: STREAM_YOU, at: at(1), by: "YOU", text: `The picture.\n\nAttached: ${join(uploads, "shot.png")}` });
post({ id: STREAM_JAGO, at: at(2), by: JAGO, text: `The rest.\n\n${diagram}\n\n\`${work}/chart.svg\`\n\nAttached: ${work}/chart.svg\nAttached: ${work}/tall.html` });
post({ id: THREAD_JAGO, at: at(3), by: JAGO, thread: STREAM_YOU, text: `In the thread.\n\nAttached: ${work}/reply.png\nAttached: ${work}/tall.html` });
server.say(JAGO, `Look at these.\n\nAttached: ${join(uploads, "shot.png")}\nAttached: ${work}/tall.html`);

const chrome = await launchChrome(WIDTH, HEIGHT, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);

try {
  const page = await openPage(cdp);
  const inFrames = await watchFrames(cdp, page);
  const errors: string[] = [];
  const opened: { url: string; body: string }[] = [];
  cdp.on("Runtime.exceptionThrown", ({ exceptionDetails }) => {
    const { text, exception } = exceptionDetails as { text: string; exception?: { description?: string } };
    errors.push((exception?.description ?? text).split("\n")[0] ?? text);
  });
  cdp.on("Network.requestWillBeSent", ({ request }) => {
    const { url, postData } = request as { url: string; postData?: string };
    if (url.endsWith("/api/files/open")) opened.push({ url, body: postData ?? "" });
  });
  const store = (id: string): string =>
    `document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$pinia._s.get(${JSON.stringify(id)})`;
  const overlay = `document.querySelector('[data-region="preview"]')`;
  const control = (label: string): string => `${overlay}.querySelector('[aria-label="${label}"]')`;
  const outside = (selector: string, region: string): string =>
    `[...document.querySelectorAll('${selector}')].filter((one) => !one.closest('[data-region="channel-thread"]') === ${region === "stream"})`;
  const photo = (needle: string, region: string): string =>
    `${outside("button.photo", region)}.find((one) => one.querySelector('img').src.includes('${needle}'))`;

  const centreOf = (element: string): Promise<Point | undefined> =>
    page.run(`(() => { const el = ${element}; if (!el) return undefined; el.scrollIntoView({ block: 'center', inline: 'center' }); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  const mouse = (type: string, to: Point, extra: object = {}): Promise<unknown> =>
    page.send("Input.dispatchMouseEvent", { type, x: to.x, y: to.y, button: type === "mouseMoved" ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1, ...extra });
  const press = async (to: Point | undefined): Promise<void> => {
    if (!to) return;
    await mouse("mouseMoved", to);
    await sleep(120);
    await mouse("mousePressed", to);
    await mouse("mouseReleased", to);
    await sleep(500);
  };
  const pressOn = async (element: string): Promise<void> => press(await centreOf(element));
  const drag = async (from: Point, by: Point): Promise<void> => {
    await mouse("mouseMoved", from);
    await mouse("mousePressed", from, { buttons: 1 });
    for (let step = 1; step <= 8; step++)
      await mouse("mouseMoved", { x: from.x + (by.x * step) / 8, y: from.y + (by.y * step) / 8 }, { buttons: 1 });
    await mouse("mouseReleased", { x: from.x + by.x, y: from.y + by.y }, { buttons: 1 });
    await sleep(400);
  };
  const wheel = async (to: Point, deltaY: number, modifiers = 0): Promise<void> => {
    await mouse("mouseMoved", to);
    await page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: to.x, y: to.y, deltaX: 0, deltaY, modifiers });
    await sleep(500);
  };
  const escape = async (): Promise<void> => {
    for (const type of ["keyDown", "keyUp"]) await page.send("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await sleep(500);
  };
  const isOpen = (): Promise<boolean> => page.run(`!!${overlay}`);
  const pictureDrawn = async (): Promise<void> => {
    await until(() => page.run<boolean>(`${overlay}?.querySelector('[data-region="preview-picture"]')?.dataset.loaded === 'true'`), 10_000);
    await sleep(400);
  };
  const dismiss = async (how: "esc" | "scrim"): Promise<void> => {
    for (let attempt = 0; attempt < 2 && (await isOpen()); attempt++) {
      if (how === "esc") await escape();
      else await press({ x: 20, y: HEIGHT / 2 });
    }
  };
  const facts = (): Promise<Facts | undefined> =>
    page.run(`(() => {
      const root = ${overlay}; if (!root) return undefined;
      const box = (el) => { if (!el) return undefined; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
      const picture = root.querySelector('[data-region="preview-picture"]');
      const style = picture && getComputedStyle(picture);
      return { kind: root.dataset.kind, root: box(root), picture: box(picture), radius: style ? style.borderTopLeftRadius : '', shadow: style ? style.boxShadow : '',
        label: root.querySelector('.level')?.textContent.trim() ?? '', card: box(root.querySelector('[data-region="preview-page"], [data-region="preview-diagram"]')),
        hasOpen: !!root.querySelector('[data-region="preview-open"]') };
    })()`);
  const pixels = async (): Promise<(x: number, y: number) => number[]> => {
    const { data } = await page.send<{ data: string }>("Page.captureScreenshot", { format: "png" });
    const decoded = Png.decode(Buffer.from(data, "base64"));
    return (x, y) => rgb(decoded.at(Math.round(x * SCALE), Math.round(y * SCALE)));
  };
  const colorOf = async (token: string): Promise<number[]> => {
    const css = await page.run<string>(`(() => { const probe = document.createElement('div'); probe.style.background = 'var(--${token})'; document.body.append(probe); const color = getComputedStyle(probe).backgroundColor; probe.remove(); return color; })()`);
    return (css.match(/\d+/g) ?? []).slice(0, 3).map(Number);
  };
  const shoot = async (name: string): Promise<void> => {
    if (!process.env.PREVIEW_SHOTS) return;
    const { data } = await page.send<{ data: string }>("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(process.env.PREVIEW_SHOTS, `${name}.png`), Buffer.from(data, "base64"));
  };
  const frameFacts = (): Promise<{ y: number; zoom: string; h: number; text: string }[]> =>
    inFrames("({ y: scrollY, zoom: document.documentElement.style.zoom, h: innerHeight, text: document.body?.innerText ?? '' })");
  const bigFrame = async (): Promise<{ y: number; zoom: string; h: number; text: string } | undefined> => (await frameFacts()).find((one) => one.h > 700);

  const veil = async (label: string, ground: number[][]): Promise<void> => {
    const seen = await pixels();
    const corners = CORNERS.map((one) => seen(one.x, one.y));
    const now = await facts();
    check(`${label}: the scrim is dark at all four corners`, corners.every((one) => luminance(one) < 110), corners.map(String).join(" | "));
    check(`${label}: it is darker than the page under it`, corners.every((one, index) => luminance(one) < luminance(ground[index] ?? [255, 255, 255])), `${corners.map((one) => Math.round(luminance(one)))} against ${ground.map((one) => Math.round(luminance(one)))}`);
    check(`${label}: it covers the whole window`, !!now && now.root.x === 0 && now.root.y === 0 && now.root.w === WIDTH && now.root.h === HEIGHT, JSON.stringify(now?.root));
  };
  const groundNow = async (): Promise<number[][]> => {
    const seen = await pixels();
    return CORNERS.map((one) => seen(one.x, one.y));
  };

  await page.send("Network.enable");
  await page.send("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: HEIGHT, deviceScaleFactor: SCALE, mobile: false });
  await page.send("Page.navigate", { url: `${server.url}/manifest.webmanifest` });
  await sleep(300);
  await page.run(`localStorage.setItem('cela-theme', 'light')`);
  await page.send("Page.navigate", { url: `${server.url}/` });
  await until(() => page.run<boolean>(`!!document.querySelector('#__nuxt')?.__vue_app__?.config.globalProperties.$pinia`));
  await sleep(1500);
  await page.run(`${store("task")}.show({ slug: ${JSON.stringify(SLUG)} })`);
  await until(() => page.run<boolean>(`document.querySelectorAll('article.post').length >= 2`));
  await sleep(2500);

  for (const theme of ["light", "dark"]) {
    await page.run(`document.documentElement.setAttribute('data-theme', '${theme}')`);
    await sleep(900);
    console.log(`--- ${theme}`);

    const ground = await groundNow();
    await pressOn(photo("shot.png", "stream"));
    await pictureDrawn();
    const fit = await facts();
    check(`${theme}: a click on a picture in the stream opens the preview`, fit?.kind === "picture", fit?.kind);
    await veil(`${theme}: picture`, ground);
    const stage = { w: WIDTH - 96, h: HEIGHT - 88 };
    const wanted = Math.min(stage.w, (stage.h * 1200) / 700, 1200);
    check(`${theme}: at fit it sits inside the stage with a radius and a shadow`, !!fit?.picture && Math.abs(fit.picture.w - wanted) < 2 && fit.radius === "10px" && fit.shadow !== "none", JSON.stringify({ w: fit?.picture?.w, radius: fit?.radius }));
    check(`${theme}: the controls are Open, the zoom and a close`, fit?.hasOpen === true && fit.label === "100%");
    const seen = await pixels();
    const middle = fit?.picture ? seen(fit.picture.x + fit.picture.w / 2, fit.picture.y + fit.picture.h / 2) : [];
    check(`${theme}: the picture itself is drawn over the scrim`, middle.length > 0 && middle.join() !== seen(CORNERS[0]?.x ?? 0, CORNERS[0]?.y ?? 0).join(), middle.join());
    await shoot(`picture-fit-${theme}`);

    await press(await centreOf(control("Zoom in")));
    const first = await facts();
    check(`${theme}: Zoom in grows the picture to 110% and it loses its radius and shadow`, !!first?.picture && !!fit?.picture && first.label === "110%" && Math.abs(first.picture.w / fit.picture.w - 1.1) < 0.01 && first.radius === "0px" && isFlat(first.shadow), JSON.stringify({ label: first?.label, radius: first?.radius, shadow: first?.shadow, ratio: first?.picture && fit?.picture ? first.picture.w / fit.picture.w : undefined }));
    for (let n = 0; n < 6 && (await facts())?.label !== "200%"; n++) await press(await centreOf(control("Zoom in")));
    const big = await facts();
    check(`${theme}: it bleeds past the window's edges once zoomed`, !!big?.picture && big.picture.x < 0 && big.picture.x + big.picture.w > WIDTH, JSON.stringify(big?.picture));
    const before = big?.picture;
    await drag({ x: WIDTH / 2, y: HEIGHT / 2 }, { x: -120, y: -80 });
    const after = (await facts())?.picture;
    check(`${theme}: dragging moves the picture with the pointer`, !!before && !!after && Math.abs(after.x - before.x + 120) < 2 && Math.abs(after.y - before.y + 80) < 2, `${after && before ? `${Math.round(after.x - before.x)}, ${Math.round(after.y - before.y)}` : "no picture"}`);
    check(`${theme}: a drag that ends over the scrim does not close it`, await isOpen());
    await shoot(`picture-zoomed-${theme}`);

    const target = { x: 800, y: 400 };
    const held = after && { u: (target.x - after.x) / after.w, v: (target.y - after.y) / after.h };
    await wheel(target, -120, 2);
    const pinched = await facts();
    check(`${theme}: a pinch zooms about the pointer`, !!held && !!pinched?.picture && pinched.label !== "200%" && Math.abs((target.x - pinched.picture.x) / pinched.picture.w - held.u) < 0.01 && Math.abs((target.y - pinched.picture.y) / pinched.picture.h - held.v) < 0.01, `${pinched?.label}`);
    await press(await centreOf(`${overlay}.querySelector('.level')`));
    const fitted = await facts();
    check(`${theme}: the percentage button goes back to fit`, fitted?.label === "100%" && !!fitted.picture && !!fit?.picture && Math.abs(fitted.picture.w - fit.picture.w) < 2 && fitted.radius === "10px");
    await dismiss("esc");
    check(`${theme}: Esc closes the picture`, !(await isOpen()));

    await pressOn(photo("chart.svg", "stream"));
    await pictureDrawn();
    const svg = await facts();
    const card = await pixels();
    check(`${theme}: a click on an svg opens it on a white card with a radius of 12`, svg?.kind === "svg" && !!svg.picture && svg.radius === "12px" && card(svg.picture.x + 8, svg.picture.y + svg.picture.h / 2).join() === "255,255,255", JSON.stringify({ kind: svg?.kind, radius: svg?.radius }));
    await veil(`${theme}: svg`, ground);
    await shoot(`svg-${theme}`);
    await dismiss("esc");

    const diagramButton = `${outside("button.open", "stream")}.find((one) => one.querySelector('.diagram-host'))`;
    await until(() => page.run<boolean>(`!!${diagramButton}?.querySelector('.diagram-host').shadowRoot?.querySelector('svg')`), 15_000);
    await pressOn(diagramButton);
    const drawn = await facts();
    const sunken = await colorOf("sunken");
    const seenDiagram = await pixels();
    check(`${theme}: a click on a diagram opens it on the sunken surface with no Open`, drawn?.kind === "diagram" && !!drawn.card && !drawn.hasOpen && seenDiagram(drawn.card.x + 4, drawn.card.y + 4).join() === sunken.join(), `${drawn?.kind} ${drawn?.card ? seenDiagram(drawn.card.x + 4, drawn.card.y + 4) : ""} against ${sunken}`);
    const width = (): Promise<number> => page.run(`${overlay}.querySelector('[data-region="preview-diagram"] .diagram-host').shadowRoot.querySelector('svg').getBoundingClientRect().width`);
    const narrow = await width();
    await press(await centreOf(control("Zoom in")));
    check(`${theme}: Zoom in enlarges the diagram`, (await width()) > narrow * 1.05, `${Math.round(narrow)} to ${Math.round(await width())}`);
    await veil(`${theme}: diagram`, ground);
    await shoot(`diagram-${theme}`);
    await dismiss("esc");

    await pressOn(`${outside('[data-region="page-frame"]', "stream")}[0]`);
    await until(() => page.run<boolean>(`${overlay}?.querySelector('[data-region="preview-page"]')?.dataset.loaded === 'true'`), 15_000);
    await sleep(600);
    const framed = await facts();
    check(`${theme}: a click anywhere on a page opens it in a card as wide as 1120`, framed?.kind === "page" && !!framed.card && Math.abs(framed.card.w - 1120) < 2 && framed.hasOpen, JSON.stringify(framed?.card));
    await veil(`${theme}: page`, ground);
    const opening = await bigFrame();
    check(`${theme}: before any scroll the frame's document holds the page's heading`, !!opening && opening.y === 0 && opening.text.includes("Preview page heading"), opening ? `${opening.y}, ${opening.text.slice(0, 40)}` : "no frame");
    await shoot(`page-top-${theme}`);
    const top = opening?.y;
    await wheel({ x: WIDTH / 2, y: HEIGHT / 2 }, 600);
    const scrolled = (await bigFrame())?.y ?? 0;
    check(`${theme}: the page scrolls inside its card`, top === 0 && scrolled > 100, `${top} to ${scrolled}`);
    await press(await centreOf(control("Zoom in")));
    const zoomed = await bigFrame();
    check(`${theme}: Zoom in zooms the page itself`, zoomed?.zoom === "1.1", zoomed?.zoom);
    await wheel({ x: WIDTH / 2, y: HEIGHT / 2 }, -120, 2);
    const pinch = await facts();
    check(`${theme}: a pinch inside the page zooms it too, and the sidecar stays put`, !!pinch && pinch.label !== "110%" && pinch.kind === "page", pinch?.label);
    await shoot(`page-${theme}`);
    await dismiss("scrim");
    check(`${theme}: a click on the scrim closes the page`, !(await isOpen()));

    await pressOn(`${outside('[data-region="page-frame"]', "stream")}[0]`);
    await until(() => page.run<boolean>(`${overlay}?.querySelector('[data-region="preview-page"]')?.dataset.loaded === 'true'`), 15_000);
    await press({ x: WIDTH / 2, y: HEIGHT / 2 });
    await dismiss("esc");
    check(`${theme}: Esc closes the page even with the focus inside its frame`, !(await isOpen()));

    await page.run(`${store("channel")}.thread = ${JSON.stringify(STREAM_YOU)}`);
    await until(() => page.run<boolean>(`!!document.querySelector('[data-region="channel-thread"] button.photo img[src*="reply.png"]')`));
    await sleep(800);
    const inThread = `[data-region="channel-thread"]`;
    await pressOn(photo("reply.png", "thread"));
    const second = await facts();
    check(`${theme}: a picture in a thread opens the same preview`, second?.kind === "picture", second?.kind);
    await veil(`${theme}: thread picture`, ground);
    await shoot(`thread-picture-${theme}`);
    await dismiss("esc");
    check(`${theme}: Esc closes only the preview, and the thread stays`, !(await isOpen()) && (await page.run<boolean>(`!!document.querySelector('${inThread}')`)));
    await pressOn(photo("reply.png", "thread"));
    await dismiss("scrim");
    check(`${theme}: a click on the scrim closes only the preview, and the thread stays`, !(await isOpen()) && (await page.run<boolean>(`!!document.querySelector('${inThread}')`)));
    await pressOn(`${outside('[data-region="page-frame"]', "thread")}[0]`);
    await until(() => page.run<boolean>(`${overlay}?.querySelector('[data-region="preview-page"]')?.dataset.loaded === 'true'`), 15_000);
    check(`${theme}: a page in a thread opens in the preview`, (await facts())?.kind === "page");
    await dismiss("esc");
    await page.run(`${store("channel")}.thread = undefined`);
    await sleep(500);
  }

  await page.run(`document.documentElement.setAttribute('data-theme', 'light')`);
  await pressOn(photo("shot.png", "stream"));
  const paneShown = `(() => { const face = document.querySelector('[data-face="files"]'); return !!face && getComputedStyle(face).display !== 'none'; })()`;
  check("the Files pane is out of sight while the channel is up", !(await page.run<boolean>(paneShown)));
  await press(await centreOf(`${overlay}.querySelector('[data-region="preview-open"]')`));
  await sleep(1200);
  check("Open closes the preview and asks the sidecar to open the file", !(await isOpen()) && opened.some((one) => one.body.includes("shot.png")), JSON.stringify(opened.map((one) => one.body)));
  const shown = `[...document.querySelectorAll('[data-face]')].filter((one) => getComputedStyle(one).display !== 'none')`;
  await until(() => page.run<boolean>(`${shown}.length > 0`), 8000);
  const reached = await page.run<{ faces: string[]; named: boolean; channel: boolean }>(
    `({ faces: ${shown}.map((one) => one.dataset.face), named: ${shown}.some((one) => one.innerText.includes('shot.png')), channel: !!document.querySelector('[data-region="channel-front"]') })`,
  );
  check("and the pane shows the file in place of the channel", reached.faces.length > 0 && reached.named && !reached.channel && (await page.path()) === `/c/${JAGO}`, `${reached.faces.join()} at ${await page.path()}`);

  await page.send("Page.navigate", { url: `${server.url}/c/${JAGO}` });
  await until(() => page.run<boolean>(`!!document.querySelector('#__nuxt')?.__vue_app__?.config.globalProperties.$pinia`));
  await until(() => page.run<boolean>(`!!document.querySelector('[data-region="conversation"] button.photo') && !!document.querySelector('[data-region="conversation"] [data-region="page-frame"]')`), 20_000);
  await sleep(1500);
  for (const theme of ["light", "dark"]) {
    await page.run(`document.documentElement.setAttribute('data-theme', '${theme}')`);
    await sleep(900);
    const ground = await groundNow();
    await pressOn(`document.querySelector('[data-region="conversation"] button.photo')`);
    const chat = await facts();
    check(`${theme}: a picture in the chat opens the preview`, chat?.kind === "picture", chat?.kind);
    await veil(`${theme}: chat picture`, ground);
    await shoot(`chat-picture-${theme}`);
    await dismiss("esc");
    check(`${theme}: Esc closes only the preview, and the chat stays`, !(await isOpen()) && (await page.run<boolean>(`!!document.querySelector('[data-region="conversation"]')`)));
    await pressOn(`document.querySelector('[data-region="conversation"] [data-region="page-frame"]')`);
    await until(() => page.run<boolean>(`${overlay}?.querySelector('[data-region="preview-page"]')?.dataset.loaded === 'true'`), 15_000);
    check(`${theme}: a page in the chat opens in the preview`, (await facts())?.kind === "page");
    await page.run(`(() => { window.__seen = []; for (const type of ['pointerdown', 'click']) document.addEventListener(type, (e) => window.__seen.push(type + ' ' + (e.target.className || e.target.tagName) + ' @' + Math.round(e.clientX) + ',' + Math.round(e.clientY)), true); })()`);
    await dismiss("scrim");
    check(`${theme}: a click on the scrim closes it`, !(await isOpen()), await page.run<string>(`JSON.stringify({ active: document.activeElement?.tagName, seen: window.__seen })`));
  }
  check("the page raised no error while all of it ran", errors.length === 0, errors.join(" | "));
} finally {
  cdp.close();
  chrome.stop();
  await server.close();
  rmSync(work, { recursive: true, force: true });
}
Report.finish();
