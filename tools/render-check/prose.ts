import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { BgSession } from "./bg-session.ts";
import { Cdp } from "./cdp.ts";
import { launchChrome } from "./chrome.ts";
import { IsolatedServer } from "./isolated-server.ts";
import { openPage, Report, until } from "./live-page.ts";
import { Png, type Pixels } from "./png.ts";
import { StubModel } from "./stub-model.ts";

const { check } = Report;

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface Measured {
  paragraphs: (Box & { display: string; lineHeight: number })[];
  cells: (Box & { isHead: boolean; align: string; borders: string[]; textCentre: number })[];
  codes: (Box & { border: string; background: string; padding: string; color: string })[];
  area: Box;
  borderToken: string;
  codeToken: string;
}

const SLUG = "conv";
const [WIDTH, HEIGHT, SCALE] = [1280, 2200, 2];
const ANSWER = `**The restart isn't ready yet, because my test pass found two failures.**

| check | result | what it says |
|---|---|---|
| five gates | pass | 493 tests |
| \`check:more\`, \`check:reactions\` | pass | More in the thread pane and reactions |
| \`check:notices\` | **2 fail** | a hover did not stop the countdown, in both themes |
| \`check:dialog\` | **1 fail** | the page stopped answering for 30 seconds near the end |

Jan's run of \`check:notices\` passed, so the hover failure may come and go, but I won't assume that, because stopping the bar on hover is your spec. I'm rerunning it three times, plus \`check:dialog\`, on the latest main.

I took "continue" as keep working, not as the go for the restart. I'll ask for that once these pass.

**The unformatted note:** in your screenshot, a channel note in the chat draws as a plain user bubble, so the backticks show and the command lines fill it. Gus is fixing it so a note renders like a post, with the two commands as small code below the words. What you type stays as you typed it, and this doesn't touch the terminal.`;
const WIDE = Array.from({ length: 14 }, (_, n) => `column-number-${n}`);
const EXTRA = `A fence keeps its box.

\`\`\`ts
const kept = "box";
\`\`\`

| ${WIDE.join(" | ")} |
|${WIDE.map(() => "---").join("|")}|
| ${WIDE.join(" | ")} |`;
const TYPED = "typed `literal` and **stars**";
const NOTE = "Please **look** at `check:notices` first.";
const SHOTS = process.env.PROSE_SHOTS;
const LONG = `https://prometheus.example.com/query?${"g0.expr%3Dsum%28rate%28x%5B5m%5D%29%29%26".repeat(20)}`.slice(0, 600);
const WIDE_KEY = "c0ffee09";
const NARROW = 800;
const mark = (name: string): string => `${name}ROW ${LONG}`;

const model = await StubModel.start();
const server = await IsolatedServer.start({ modelUrl: model.url, mode: "default" });
mkdirSync(join(server.home, "artifacts"), { recursive: true });
writeFileSync(
  join(server.home, "artifacts", `${SLUG}.md`),
  `<!-- artifact\nslug:    ${SLUG}\ntitle:   Conversation\nkind:    permanent\nupdated: 2026-11-02\nproject: cela\nstate:   running\n-->\n# Conversation\n`,
);
const chrome = await launchChrome(WIDTH, HEIGHT, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);

const rgbOf = (css: string): number[] => (css.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
const luminance = (rgb: number[]): number => {
  const [r = 0, g = 0, b = 0] = rgb.map((one) => {
    const value = one / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (one: number[], other: number[]): number => {
  const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
};

const measure = (root: string): string => `(() => {
  const root = ${root};
  if (!root) return undefined;
  const boxOf = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
  const probe = (token) => { const el = document.createElement('div'); el.style.color = 'var(--' + token + ')'; root.append(el); const color = getComputedStyle(el).color; el.remove(); return color; };
  return {
    area: boxOf(root),
    borderToken: probe('border-strong'),
    codeToken: probe('primary-deep'),
    paragraphs: [...root.querySelectorAll('p')].map((el) => { const c = getComputedStyle(el); return { ...boxOf(el), display: c.display, lineHeight: parseFloat(c.lineHeight) }; }),
    cells: [...root.querySelectorAll('th, td')].map((el) => {
      const c = getComputedStyle(el);
      const range = document.createRange();
      range.selectNodeContents(el);
      const text = range.getBoundingClientRect();
      return { ...boxOf(el), isHead: el.tagName === 'TH', align: c.textAlign, textCentre: (text.left + text.right) / 2, borders: ['Top', 'Right', 'Bottom', 'Left'].map((side) => c['border' + side + 'Width'] + ' ' + c['border' + side + 'Style'] + ' ' + c['border' + side + 'Color']) };
    }),
    codes: [...root.querySelectorAll('code')].filter((el) => !el.closest('pre')).map((el) => { const c = getComputedStyle(el); return { ...boxOf(el), border: c.borderTopWidth, background: c.backgroundColor, padding: c.paddingLeft, color: c.color }; }),
  };
})()`;

try {
  const session = await BgSession.start(server, `[Cela] IC ${SLUG} jago-work`);
  const page = await openPage(cdp);
  const pictureOf = async (): Promise<Pixels> => {
    const { data } = await page.send<{ data: string }>("Page.captureScreenshot", { format: "png" });
    return Png.decode(Buffer.from(data, "base64"));
  };
  const answered = async (text: string, reply: string): Promise<void> => {
    model.answer(reply);
    await session.say(text);
    const last = reply.slice(-30);
    await until(async () => session.transcript().includes(last) && (await session.status()) === "idle", 30_000);
    await sleep(500);
  };
  const post = (text: string): Promise<Response> =>
    fetch(`${server.loopback}/api/tasks/${SLUG}/channel`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: server.loopback },
      body: JSON.stringify({ text }),
    });
  const rowsWith = (said: string): Record<string, unknown>[] =>
    session
      .transcript()
      .split("\n")
      .filter((line) => line.includes(said))
      .flatMap((line): Record<string, unknown>[] => {
        const row = JSON.parse(line) as Record<string, unknown>;
        return row.type === "user" || row.type === "attachment" ? [row] : [];
      });
  const originOf = (row: Record<string, unknown>): { kind?: string; plugin?: string } => {
    const held = row.type === "attachment" ? (row.attachment as Record<string, unknown>).origin : row.origin;
    return (held ?? {}) as { kind?: string; plugin?: string };
  };

  await fetch(`${server.loopback}/api/tasks/${SLUG}/channel`);
  await answered("Answer the check.", ANSWER);
  await answered("Now the rest.", EXTRA);
  await answered(TYPED, "ok then");

  const noted = await post(`@${session.key} ${NOTE}`);
  check("a post reaches the session as a note", noted.ok, String(noted.status));
  await until(async () => rowsWith("Answer in its thread").length > 0 && (await session.status()) === "idle", 30_000);
  const [noteRow] = rowsWith("Answer in its thread");
  check(
    "the transcript's origin marks the note",
    noteRow ? originOf(noteRow).plugin === "sidecar-channel-user" : false,
    JSON.stringify(noteRow && originOf(noteRow)),
  );
  const [typedRow] = rowsWith("typed `literal`");
  check(
    "and a typed message carries the page's mark, never the note's",
    typedRow ? originOf(typedRow).plugin === "sidecar-page" : false,
    JSON.stringify(typedRow && originOf(typedRow)),
  );

  const release = model.hold();
  await session.say("A long turn.");
  await until(async () => model.held() > 0, 20_000);
  await post(`@${session.key} A note **mid-turn**.`);
  await sleep(1500);
  release();
  await until(async () => rowsWith("mid-turn").length > 0 && (await session.status()) === "idle", 30_000);
  check(
    "a note mid-turn keeps the mark",
    rowsWith("mid-turn").some((row) => originOf(row).plugin === "sidecar-channel-user"),
  );
  await post(ANSWER);

  server.add({ key: WIDE_KEY, name: `[Cela] IC ${SLUG} overflow-work` });
  const entry = (type: "user" | "assistant", content: unknown, second: number): string =>
    `${JSON.stringify({ type, cwd: "/tmp/isolated", timestamp: new Date(Date.UTC(2026, 10, 4, 9, 0, second)).toISOString(), message: { role: type, content } })}\n`;
  const answerWithLong = [mark("ANSWER"), "", `- ${mark("LIST")}`, "", "| name | link |", "|---|---|", `| row | ${mark("CELL")} |`, "", "```", mark("CODE"), "```"].join("\n");
  appendFileSync(
    join(server.config, "projects", "-tmp-isolated", `${WIDE_KEY}-0000-4000-8000-000000000000.jsonl`),
    [
      entry("user", `<command-name>/fork</command-name>\n<command-message>fork</command-message>\n<command-args>${mark("CMD")}</command-args>`, 1),
      entry("user", `<local-command-stdout>${mark("PRINT")}</local-command-stdout>`, 2),
      entry("user", mark("BUBBLE"), 3),
      entry("assistant", [{ type: "text", text: answerWithLong }], 4),
    ].join(""),
  );
  const postIn = async (text: string, thread?: string): Promise<string> => {
    const sent = await fetch(`${server.loopback}/api/tasks/${SLUG}/channel`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: server.loopback },
      body: JSON.stringify({ text, ...(thread ? { thread } : {}) }),
    });
    return ((await sent.json()) as { id?: string; post?: { id?: string } }).id ?? "";
  };
  const longRoot = await postIn(mark("POST"));
  await postIn(mark("THREAD"), longRoot);

  const sideways = (selector: string, match: string, from = "el.parentElement", upTo = ""): string => `(() => {
    const el = [...document.querySelectorAll(${JSON.stringify(selector)})].find((one) => one.textContent.includes(${JSON.stringify(match)}));
    if (!el) return 'missing';
    for (let n = ${from}; n && n !== document.documentElement; n = n.parentElement) {
      if (n.scrollWidth <= n.clientWidth + 1) { if (${JSON.stringify(upTo)} && n.matches(${JSON.stringify(upTo)})) break; continue; }
      const edge = n.getBoundingClientRect().right;
      const past = [...n.querySelectorAll('*')].filter((one) => one.getBoundingClientRect().right > edge + 1).slice(0, 3).map((one) => one.tagName.toLowerCase() + '.' + String(one.className).slice(0, 30));
      return (n.tagName.toLowerCase() + '.' + n.className).slice(0, 60) + ' ' + n.scrollWidth + '>' + n.clientWidth + ' past: ' + past.join(' ');
    }
    return '';
  })()`;

  for (const theme of ["light", "dark"] as const) {
    console.log(`--- ${theme}`);
    await page.send("Emulation.setDeviceMetricsOverride", {
      width: WIDTH,
      height: HEIGHT,
      deviceScaleFactor: SCALE,
      mobile: false,
    });
    await page.send("Page.navigate", { url: `${server.url}/manifest.webmanifest` });
    await sleep(300);
    await page.run(`localStorage.setItem('cela-theme', '${theme}')`);
    await page.send("Page.navigate", { url: `${server.url}/c/${session.key}` });
    await until(
      () =>
        page.run<boolean>(
          `!!document.querySelector('.said table') && document.querySelectorAll('[data-from="channel"]').length > 1`,
        ),
      20_000,
    );
    await sleep(1200);

    const answer = `[...document.querySelectorAll('.said')].find((one) => one.textContent.includes('The unformatted note'))`;
    const found = await page.run<Measured | undefined>(measure(answer));
    if (!found) {
      check(`${theme}: the answer draws`, false);
      continue;
    }
    const picture = await pictureOf();
    const at = (x: number, y: number): string => picture.at(Math.round(x * SCALE), Math.round(y * SCALE));
    const background = at(found.area.left - 3, found.area.top + 2);
    const isBlank = (y: number): boolean => {
      for (let x = found.area.left; x < found.area.right; x += 1) if (at(x, y) !== background) return false;
      return true;
    };

    const shut = found.paragraphs.filter((one) => one.display !== "block");
    check(`${theme}: every paragraph is a block`, !shut.length, shut.map((one) => one.display).join());
    const prose = found.paragraphs.slice(1);
    const gaps = prose.slice(1).map((one, n) => one.top - (prose[n]?.bottom ?? 0));
    const lineHeight = found.paragraphs[0]?.lineHeight ?? 0;
    check(
      `${theme}: the gap between two paragraphs is one line`,
      gaps.length === 2 && gaps.every((gap) => Math.abs(gap - lineHeight) <= 0.5),
      `${gaps.join(", ")} px, a line is ${lineHeight} px`,
    );
    const blanks = prose.slice(1).map((one, n) => {
      let rows = 0;
      for (let y = Math.ceil(prose[n]?.bottom ?? 0) + 1; y < one.top - 1; y += 1) if (isBlank(y)) rows += 1;
      return rows;
    });
    check(
      `${theme}: the pixels in each gap are empty`,
      blanks.every((rows) => rows >= Math.floor(lineHeight) - 3),
      `${blanks.join(", ")} empty rows`,
    );

    const heads = found.cells.filter((one) => one.isHead);
    const body = found.cells.filter((one) => !one.isHead);
    check(
      `${theme}: the table has its header and its rows`,
      heads.length === 3 && body.length === 12,
      `${heads.length}, ${body.length}`,
    );
    const token = rgbOf(found.borderToken).join();
    const wrong = found.cells.flatMap((one) =>
      one.borders.filter(
        (side) => !side.startsWith("1px solid") || rgbOf(side.replace(/^\S+ \S+ /, "")).join() !== token,
      ),
    );
    check(`${theme}: every cell has its four borders in the token`, !wrong.length, wrong.slice(0, 2).join(" / "));
    const lineAt = (x: number, y: number, isAcross: boolean): boolean => {
      for (let step = -1.5; step <= 1.5; step += 0.5) {
        const [sx, sy] = isAcross ? [x, y + step] : [x + step, y];
        if (at(sx, sy) !== background) return true;
      }
      return false;
    };
    const missing = found.cells.filter(({ left, right, top, bottom }) => {
      const [midX, midY] = [(left + right) / 2, (top + bottom) / 2];
      const sides = [
        lineAt(midX, top, true),
        lineAt(midX, bottom, true),
        lineAt(left, midY, false),
        lineAt(right, midY, false),
      ];
      return !sides.every(Boolean);
    });
    check(
      `${theme}: the pixels show all four lines on every cell`,
      !missing.length,
      `${missing.length} of ${found.cells.length} short`,
    );
    const offCentre = heads.filter((one) => Math.abs(one.textCentre - (one.left + one.right) / 2) > 1.5);
    check(
      `${theme}: headers are centred`,
      !offCentre.length && heads.every((one) => one.align === "center"),
      heads.map((one) => one.align).join(),
    );

    const coded = found.codes.filter(
      (one) => one.border !== "0px" || one.background !== "rgba(0, 0, 0, 0)" || one.padding !== "0px",
    );
    check(
      `${theme}: inline code has no border, background or padding`,
      found.codes.length > 4 && !coded.length,
      JSON.stringify(coded[0] ?? found.codes.length),
    );
    const inked = found.codes.filter(({ left, right, top }) =>
      [
        [left + 0.5, top + 0.5],
        [right - 0.5, top + 0.5],
        [(left + right) / 2, top + 0.5],
        [left - 1, top + 0.5],
      ].some(([x = 0, y = 0]) => at(x, y) !== background),
    );
    check(
      `${theme}: the top edge of inline code shows only the page`,
      !inked.length,
      `${inked.length} of ${found.codes.length}`,
    );
    const color = rgbOf(found.codes[0]?.color ?? "");
    check(
      `${theme}: inline code reads in the token`,
      color.join() === rgbOf(found.codeToken).join(),
      found.codes[0]?.color,
    );
    const ratio = contrast(color, background.split(",").map(Number));
    check(`${theme}: and it clears 4.5 to 1 on the page`, ratio >= 4.5, ratio.toFixed(2));
    if (SHOTS) {
      const clip = {
        x: found.area.left - 16,
        y: found.area.top - 12,
        width: found.area.right - found.area.left + 32,
        height: found.area.bottom - found.area.top + 24,
        scale: 1,
      };
      const { data } = await page.send<{ data: string }>("Page.captureScreenshot", { format: "png", clip });
      writeFileSync(join(SHOTS, `answer-${theme}.png`), Buffer.from(data, "base64"));
    }

    const extra = `[...document.querySelectorAll('.said')].find((one) => one.textContent.includes('A fence keeps its box'))`;
    const fence = await page.run<{ border: string; background: string; color: string } | undefined>(
      `(() => { const el = ${extra}?.querySelector('figure.code'); if (!el) return undefined; const c = getComputedStyle(el); return { border: c.borderTopWidth, background: c.backgroundColor, color: getComputedStyle(el.querySelector('pre code')).color }; })()`,
    );
    check(
      `${theme}: a code block keeps its box`,
      !!fence && fence.border !== "0px" && fence.background !== "rgba(0, 0, 0, 0)",
      JSON.stringify(fence),
    );
    const wide = await page.run<{
      scroll: number;
      client: number;
      column: number;
      columnClient: number;
      overflow: string;
    }>(
      `(() => { const el = ${extra}.querySelector('table'); const column = document.querySelector('.column'); return { scroll: el.scrollWidth, client: el.clientWidth, overflow: getComputedStyle(el).overflowX, column: column.scrollWidth, columnClient: column.clientWidth }; })()`,
    );
    check(
      `${theme}: a wide table scrolls inside itself`,
      wide.overflow === "auto" && wide.scroll > wide.client && wide.column <= wide.columnClient,
      JSON.stringify(wide),
    );

    const note = await page.run<{
      count: number;
      ticks: boolean;
      bold: boolean;
      code: string;
      mention: boolean;
      labels: string[];
      lines: number[];
      below: boolean;
      small: boolean;
      color: string;
    }>(`(() => {
      const all = [...document.querySelectorAll('[data-from="channel"]')];
      const el = all.find((one) => one.textContent.includes('check:notices first'));
      const words = el.querySelector('.prose');
      const commands = [...el.querySelectorAll('.hint-command')];
      return {
        count: all.length,
        ticks: words.textContent.includes('\`') || words.textContent.includes('**'),
        bold: !!words.querySelector('strong'),
        code: words.querySelector('code')?.textContent ?? '',
        mention: !!words.querySelector('.mention'),
        labels: [...el.querySelectorAll('.hint-label')].map((one) => one.textContent),
        lines: commands.map((one) => one.getClientRects().length),
        below: commands.every((one) => one.getBoundingClientRect().top >= words.getBoundingClientRect().bottom),
        small: commands.every((one) => parseFloat(getComputedStyle(one).fontSize) < parseFloat(getComputedStyle(words).fontSize)),
        color: getComputedStyle(commands[0]).whiteSpace,
      };
    })()`);
    check(`${theme}: a note draws as a note, mid-turn too`, note.count === 2, String(note.count));
    check(
      `${theme}: its words render through Prose`,
      !note.ticks && note.bold && note.code === "check:notices" && note.mention,
      JSON.stringify(note),
    );
    check(
      `${theme}: its two commands are code below the words, smaller and on one line each`,
      note.labels.length === 2 && note.below && note.small && note.lines.every((one) => one === 1),
      JSON.stringify({ labels: note.labels, lines: note.lines, below: note.below, small: note.small }),
    );

    const typed = await page.run<{ text: string; hasCode: boolean; hasStrong: boolean } | undefined>(
      `(() => { const el = [...document.querySelectorAll('.you .bubble')].find((one) => one.textContent.includes('typed')); return el && { text: el.textContent.trim(), hasCode: !!el.querySelector('code'), hasStrong: !!el.querySelector('strong') }; })()`,
    );
    check(
      `${theme}: what a person types stays as typed`,
      typed?.text === TYPED && !typed.hasCode && !typed.hasStrong,
      JSON.stringify(typed),
    );
    if (SHOTS) {
      const box = await page.run<Box>(
        `(() => { const r = [...document.querySelectorAll('[data-from="channel"]')][0].getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; })()`,
      );
      const clip = {
        x: box.left - 16,
        y: box.top - 12,
        width: box.right - box.left + 32,
        height: box.bottom - box.top + 24,
        scale: 1,
      };
      const { data } = await page.send<{ data: string }>("Page.captureScreenshot", { format: "png", clip });
      writeFileSync(join(SHOTS, `note-${theme}.png`), Buffer.from(data, "base64"));
    }

    await page.send("Page.navigate", { url: `${server.url}/#/channel/${SLUG}/${session.key}` });
    const inPost = `[...document.querySelectorAll('article.post .text')].find((one) => one.textContent.includes('The unformatted note'))`;
    await until(() => page.run<boolean>(`!!${inPost}`), 15_000);
    await sleep(800);
    const posted = await page.run<Measured | undefined>(measure(inPost));
    const postGaps = (posted?.paragraphs.slice(1) ?? [])
      .slice(1)
      .map((one, n) => one.top - (posted?.paragraphs[n + 1]?.bottom ?? 0));
    const postLine = posted?.paragraphs[0]?.lineHeight ?? 0;
    check(
      `${theme}: a post has the same one-line gaps`,
      postGaps.length === 2 && postGaps.every((gap) => Math.abs(gap - postLine) <= 0.5),
      `${postGaps.join(", ")} px, a line is ${postLine} px`,
    );
    check(
      `${theme}: a post has the same grid`,
      !!posted &&
        posted.cells.length === 15 &&
        posted.cells.every((one) => one.borders.every((side) => side.startsWith("1px solid"))),
    );
    check(
      `${theme}: a post has the same inline code`,
      !!posted &&
        posted.codes.length > 4 &&
        posted.codes.every((one) => one.border === "0px" && one.background === "rgba(0, 0, 0, 0)"),
    );

    const channelStore = `document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$pinia._s.get('channel')`;
    for (const width of [WIDTH, NARROW]) {
      const at = width === WIDTH ? "" : ` at ${width} px`;
      await page.send("Emulation.setDeviceMetricsOverride", { width, height: HEIGHT, deviceScaleFactor: SCALE, mobile: false });
      await page.send("Page.navigate", { url: `${server.url}/c/${WIDE_KEY}` });
      await until(() => page.run<boolean>(`!!document.querySelector('.said td')`), 20_000);
      await sleep(800);
      const rows: [string, string, string, string?][] = [
        ["a command row", ".ran .line", "CMDROW"],
        ["what a command printed", ".ran .printed", "PRINTROW"],
        ["a bubble", ".you .bubble", "BUBBLEROW"],
        ["an answer", ".said p", "ANSWERROW"],
        ["a list", ".said li", "LISTROW"],
        ["a table cell", ".said td", "CELLROW", "el.closest('table').parentElement"],
        ["a code block", ".said figure.code pre", "CODEROW", "el.closest('figure').parentElement"],
      ];
      for (const [name, selector, match, from] of rows) {
        const where = await page.run<string>(sideways(selector, match, from));
        check(`${theme}: ${name} with a 600 character link never scrolls the chat sideways${at}`, where === "", where);
      }
      const inside = await page.run<{ cell: number; table: number; code: string }>(
        `(() => { const scrolls = (el) => !!el && el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX); const within = (selector, match) => [...document.querySelectorAll(selector)].find((one) => one.textContent.includes(match)); const cell = within('.said td', 'CELLROW'); const code = within('.said figure.code pre', 'CODEROW'); return { cell: cell.getBoundingClientRect().right - cell.closest('table').getBoundingClientRect().right, table: cell.closest('table').scrollWidth - cell.closest('table').clientWidth, code: String(scrolls(code) || scrolls(code?.parentElement)) }; })()`,
      );
      check(`${theme}: a long cell wraps inside its table, and the code block keeps scrolling inside itself${at}`, inside.cell <= 1 && inside.table <= 1 && inside.code === "true", JSON.stringify(inside));
      check(`${theme}: and the page does not scroll sideways${at}`, await page.run<boolean>(`document.documentElement.scrollWidth <= window.innerWidth`));

      await page.send("Page.navigate", { url: `${server.url}/#/channel/${SLUG}` });
      await until(() => page.run<boolean>(`!![...document.querySelectorAll('article.post .text')].find((one) => one.textContent.includes('POSTROW'))`), 20_000);
      await sleep(600);
      const postWhere = await page.run<string>(sideways("article.post .text", "POSTROW"));
      check(`${theme}: a channel post with a 600 character link never scrolls the channel sideways${at}`, postWhere === "", postWhere);
      await page.run(`${channelStore}.thread = ${JSON.stringify(longRoot)}`);
      await until(() => page.run<boolean>(`!![...document.querySelectorAll('[data-region="channel-thread"] article.post .text')].find((one) => one.textContent.includes('THREADROW'))`), 15_000);
      await sleep(600);
      const threadWhere = await page.run<string>(sideways('[data-region="channel-thread"] article.post .text', "THREADROW", "el.parentElement", "aside.thread"));
      check(`${theme}: and neither does a thread${at}`, threadWhere === "", threadWhere);
      await page.run(`${channelStore}.thread = undefined`);
    }
  }
} catch (error) {
  check("the check ran to its end", false, String(error));
} finally {
  cdp.close();
  chrome.stop();
  await server.close();
  model.close();
}
Report.finish();
