import { setTimeout as sleep } from "node:timers/promises";
import { BgSession } from "./bg-session.ts";
import { Cdp } from "./cdp.ts";
import { launchChrome } from "./chrome.ts";
import { IsolatedServer } from "./isolated-server.ts";
import { openPage, Report, until, type LivePage } from "./live-page.ts";
import { StubModel } from "./stub-model.ts";

const { check } = Report;

const ASK = "Review the row menu change";
const ANSWER = `Two things to fix before you push, and one that can wait.

## Must fix

- Rename is missing from the row menu.
- Copy id copies the whole key.

\`\`\`ts [src/tree/menu.ts:6-9]
const rename = "Rename";
const copy = "Copy id";
\`\`\`

## Can wait

Reveal in the tree scrolls to the row.`;

const model = await StubModel.start();
const server = await IsolatedServer.start({ modelUrl: model.url, mode: "default" });
const chrome = await launchChrome(1280, 900, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);

// The conversation opens with the session's own first turn, so every selector below reads the reply to ASK, the last one.
const REPLY = `[...document.querySelectorAll('.said')].at(-1)`;
const HEAD = `[...document.querySelectorAll('.you[data-fold="head"]')].find((one) => one.textContent.includes(${JSON.stringify(ASK)}))`;
const TURN_STUB = `[...document.querySelectorAll('.fold-stub[data-fold="turn"]')].find((one) => one.textContent.includes(${JSON.stringify(ASK)}))`;

const SAIDS = `document.querySelectorAll('.said').length`;
const PEAK = `window.__peak = 0; new MutationObserver(() => { window.__peak = Math.max(window.__peak, document.querySelectorAll('.said').length); }).observe(document, { childList: true, subtree: true });`;
const HOLD_MS = 5000;

let gated: { page: LivePage; how: "fail" | "hold" } | undefined;
let paused = 0;
cdp.on("Fetch.requestPaused", ({ requestId }) => {
  if (!gated) return;
  const { page, how } = gated;
  paused += 1;
  const answered =
    how === "fail"
      ? page.send("Fetch.failRequest", { requestId, errorReason: "Failed" })
      : sleep(HOLD_MS).then(() => page.send("Fetch.continueRequest", { requestId }));
  void answered.catch(() => undefined);
});
const gate = (page: LivePage, how: "fail" | "hold"): Promise<unknown> => {
  gated = { page, how };
  paused = 0;
  return page.send("Fetch.enable", { patterns: [{ urlPattern: "*/api/sessions/folds*" }] });
};
const freshPage = async (): Promise<LivePage> => {
  const { browserContextId } = await cdp.send<{ browserContextId: string }>("Target.createBrowserContext", {});
  return openPage(cdp, browserContextId);
};

const frames = (page: LivePage): Promise<number> => page.run<number>(`${REPLY}?.querySelectorAll('.fold-frame').length ?? 0`);
const stubs = (page: LivePage): Promise<number> => page.run<number>(`${REPLY}?.querySelectorAll('.fold-stub').length ?? 0`);
const waitFor = (page: LivePage, expression: string): Promise<boolean> =>
  until(() => page.run<boolean>(`!!(${expression})`), 15_000);
const heldFolds = async (): Promise<Record<string, string[]>> =>
  (await (await fetch(`${server.loopback}/api/sessions/folds`)).json()) as Record<string, string[]>;

const digest = (page: LivePage): Promise<string> =>
  page.run<string>(`[...document.querySelectorAll('.column > *')].map((el) => el.tagName.toLowerCase() + '.' + el.className.split(' ')[0]
    + '[' + (el.getAttribute('data-fold') ?? '') + ']' + el.querySelectorAll('.fold-frame').length + 'f' + el.querySelectorAll('.fold-stub').length + 's '
    + el.textContent.replace(/\\s+/g, ' ').slice(0, 24)).join(' | ')`);

const press = (label: string): string => `(() => {
  const frame = [...${REPLY}.querySelectorAll('.fold-frame')].find(
    (one) => one.querySelector(':scope > .fold-handle')?.getAttribute('aria-label') === ${JSON.stringify(label)});
  frame?.querySelector(':scope > .fold-handle').click();
  return !!frame;
})()`;

try {
  const session = await BgSession.start(server, "[Cela] IC folds fold-check");
  model.answer(ANSWER);
  await session.say(ASK);
  await until(async () => session.transcript().includes("scrolls to the row") && (await session.status()) === "idle", 30_000);

  const page = await openPage(cdp);
  await page.openDocked(server.url, `/c/${session.key}`);
  const isDrawn = await until(async () => (await frames(page)) === 6, 20_000);
  check("a reply draws each of its blocks in a fold", isDrawn, isDrawn ? "" : `${await frames(page)} frames in ${await digest(page)}`);
  const replies = await page.run<number>(SAIDS);

  const pointerOf = (): Promise<{ x: number; y: number }> =>
    page.run<{ x: number; y: number }>(`(() => {
      const frame = [...${REPLY}.querySelectorAll('.fold-frame')].find((one) => one.querySelector(':scope > .fold-body > h2')?.textContent === 'Must fix');
      const box = frame.querySelector('h2').getBoundingClientRect();
      return { x: box.left + 20, y: box.top + box.height / 2 };
    })()`);
  // A headless page that paints no frame never moves a transition, so the check reads where it ends.
  const shown = (): Promise<string> =>
    page.run<string>(`[...${REPLY}.querySelectorAll('.fold-handle')].filter((one) => {
      one.getAnimations().forEach((animation) => animation.finish());
      return getComputedStyle(one).opacity === '1';
    }).map((one) => one.getAttribute('aria-label')).join()`);
  let nudge = 0;
  const isShown = await until(async () => {
    const at = await pointerOf();
    await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: at.x + (nudge++ % 2), y: at.y, button: "none" });
    return (await shown()) === "Hide this section";
  }, 5000);
  check(
    "the pointer over a heading shows the handle of its section and no other",
    isShown,
    isShown
      ? ""
      : await page.run<string>(`(() => {
          const frame = [...${REPLY}.querySelectorAll('.fold-frame')].find((one) => one.querySelector(':scope > .fold-body > h2')?.textContent === 'Must fix');
          return 'frame hovered ' + frame.matches(':hover') + ' handle opacity ' + getComputedStyle(frame.querySelector(':scope > .fold-handle')).opacity
            + ' hover media ' + matchMedia('(hover: hover) and (pointer: fine)').matches + ' visible ' + document.visibilityState;
        })()`),
  );

  await page.run(press("Hide this section"));
  check(
    "a hidden section is one stub that says what it hides",
    await waitFor(page, `${REPLY}.querySelector('.fold-stub')?.innerText.replace(/\\s+/g, ' ').includes('Must fix Rename is missing from the row menu. section · 2 blocks')`),
  );
  check("what the section held is gone from the page", await waitFor(page, `!${REPLY}.querySelector('pre')`));

  await page.run(press("Hide this paragraph"));
  await page.run(press("Hide this section"));
  check("a paragraph and the next section fold the same way", await waitFor(page, `${REPLY}.querySelectorAll('.fold-stub').length === 3`));

  await page.run(`${HEAD}.querySelector('.fold-handle').click()`);
  const isTurnFolded = await waitFor(page, `${TURN_STUB} && ${SAIDS} === ${replies - 1}`);
  check("the whole turn folds into one stub with your words", isTurnFolded, isTurnFolded ? "" : await digest(page));
  const turnStub = await page.run<string>(`${TURN_STUB}?.innerText.replace(/\\s+/g, ' ') ?? ''`);
  check("its stub says turn and its time, and counts nothing", turnStub.includes(ASK) && /turn · \d\d:\d\d/.test(turnStub) && !turnStub.includes("block"), turnStub);

  const folded = await heldFolds();
  check("the server keeps all four folds of the conversation", folded[session.key]?.length === 4, JSON.stringify(folded));

  await page.run(`window.__old = true`);
  await page.send("Page.reload");
  await until(() => page.run<boolean>(`!window.__old`), 20_000);
  check("after a reload the turn is still hidden, because the server keeps it", await waitFor(page, TURN_STUB));
  const isShut = (await page.run<number>(SAIDS)) === replies - 1;
  check("and the reply to it is not on the page", isShut, isShut ? "" : await digest(page));

  const other = await freshPage();
  await other.openDocked(server.url, `/c/${session.key}`);
  check("a browser that never hid anything draws the same stub", await waitFor(other, TURN_STUB));

  const slow = await freshPage();
  await slow.send("Page.addScriptToEvaluateOnNewDocument", { source: PEAK });
  await gate(slow, "hold");
  await slow.openDocked(server.url, `/c/${session.key}`);
  await until(async () => paused > 0, 20_000);
  await sleep(HOLD_MS / 2);
  const withheld = await slow.run<number>(`document.querySelectorAll('.said, .you').length`);
  check("while the folds are on their way the chat draws no block", withheld === 0, `${withheld} blocks, ${paused} requests held`);
  const isLanded = await waitFor(slow, `${TURN_STUB} && ${SAIDS} === ${replies - 1}`);
  const peak = await slow.run<number>(`window.__peak`);
  check("once they land the turn is hidden, and the reply to it never drew open on the way", isLanded && peak === replies - 1, `peak ${peak} of ${replies}`);
  await slow.send("Fetch.disable");

  const failing = await freshPage();
  await gate(failing, "fail");
  await failing.openDocked(server.url, `/c/${session.key}`);
  const isOpen = await waitFor(failing, `${SAIDS} === ${replies} && !document.querySelector('.fold-stub')`);
  check("when the folds cannot be fetched the chat still draws, with every block open", isOpen && paused > 0, isOpen ? `${paused} failed` : await digest(failing));

  await page.run(`${TURN_STUB}.click()`);
  check(
    "a click on the turn stub brings the turn back, with the blocks hidden inside it still hidden",
    await waitFor(page, `!(${TURN_STUB}) && ${REPLY}.querySelectorAll('.fold-stub').length === 3`),
  );
  check("and the other window follows without a reload", await waitFor(other, `${REPLY}.querySelectorAll('.fold-stub').length === 3`));

  for (let left = 3; left > 0; left -= 1) {
    await page.run(`${REPLY}.querySelector('.fold-stub').click()`);
    await waitFor(page, `${REPLY}.querySelectorAll('.fold-stub').length === ${left - 1}`);
  }
  check(
    "every stub opens its block in place",
    (await frames(page)) === 6 && (await stubs(page)) === 0 && !!(await page.run(`!!${REPLY}.querySelector('pre')`)),
  );
  await sleep(300);
  check("and the server holds nothing", Object.keys(await heldFolds()).length === 0, JSON.stringify(await heldFolds()));

  model.callNext({
    name: "AskUserQuestion",
    input: { questions: [{ question: "Which one?", header: "Pick", multiSelect: false, options: [{ label: "A", description: "a" }, { label: "B", description: "b" }] }] },
  });
  await session.say("ask me one");
  check("a question draws", await waitFor(page, `document.querySelector('[data-region="question"]')`));
  const heads = await page.run<boolean[]>(`[...document.querySelectorAll('.you[data-fold="head"]')].map((one) => !!one.querySelector('.fold-handle'))`);
  check("a turn that waits on a question has no handle, and the two before it keep theirs", heads.join() === "true,true,false", heads.join());
} catch (error) {
  check("the check ran to its end", false, String(error));
} finally {
  cdp.close();
  chrome.stop();
  await server.close();
  model.close();
}
Report.finish();
