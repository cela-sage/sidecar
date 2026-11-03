import { Cdp } from "./cdp.ts";
import { BgSession } from "./bg-session.ts";
import { launchChrome } from "./chrome.ts";
import { IsolatedServer } from "./isolated-server.ts";
import { openPage, Report, until } from "./live-page.ts";
import { StubModel } from "./stub-model.ts";

const { check } = Report;

const model = await StubModel.start();
const server = await IsolatedServer.start({ modelUrl: model.url, mode: "default" });
const chrome = await launchChrome(1280, 900, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);
const page = await openPage(cdp);

const card = `document.querySelector('[data-region="question"]')`;
const isOpen = (): Promise<boolean> => until(() => page.run<boolean>(`!!${card}`), 30_000);
const isShut = (): Promise<boolean> => until(() => page.run<boolean>(`!${card}`), 30_000);
const type = (text: string): Promise<unknown> =>
  page.run(`(() => {
    const field = ${card}.querySelector('input');
    field.value = ${JSON.stringify(text)};
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  })()`);
const press = (label: string): Promise<unknown> =>
  page.run(`[...${card}.querySelectorAll('button')].find((one) => one.textContent.includes(${JSON.stringify(label)})).click()`);

const asked = (multiSelect: boolean, question: string): object => ({
  questions: [
    {
      question,
      header: "Color",
      multiSelect,
      options: [
        { label: "Red", description: "Warm" },
        { label: "Blue", description: "Cold" },
      ],
    },
  ],
});

try {
  const session = await BgSession.start(server, "[Cela] IC question");
  const { key, say, status, transcript } = session;
  await page.openDocked(server.url, `/c/${key}`);

  model.callNext({ name: "AskUserQuestion", input: asked(false, "Which color first?") });
  await say("ask me one");
  check("a real AskUserQuestion draws in the chat", await isOpen());
  check(
    "its last option is the free text, under Red and Blue",
    await page.run<boolean>(`(() => {
      const group = ${card}.querySelector('[role="group"]');
      const last = group.lastElementChild;
      return group.children.length === 3 && last.querySelector('input') && !last.matches('button');
    })()`),
  );
  await type("teal, from my own words");
  check("a typed answer closes the question", await isShut());
  check(
    "the model reads the typed words as the answer",
    await until(async () => transcript().includes("teal, from my own words"), 20_000),
  );
  await until(async () => (await status()) === "idle", 20_000);

  model.callNext({ name: "AskUserQuestion", input: asked(true, "Which colors second?") });
  await say("ask me several");
  check("a multi-select question draws", await isOpen());
  await press("Red");
  await type("amber");
  check("Enter sends the picks with the typed answer", await isShut());
  check("the model reads both", await until(async () => transcript().includes("Red, amber"), 20_000));
  await until(async () => (await status()) === "idle", 20_000);

  model.callNext({ name: "Bash", input: { command: "rm -f never-there-at-all", description: "Remove a file" } });
  await say("run something");
  check("a permission prompt draws through the same card", await isOpen());
  check(
    "a permission prompt has no free text",
    await page.run<boolean>(`!${card}.querySelector('input') && ${card}.innerText.includes('Allow once')`),
  );
  await press("No");
  check("No closes it", await isShut());
} catch (error) {
  check("the check ran to its end", false, String(error));
} finally {
  cdp.close();
  chrome.stop();
  await server.close();
  model.close();
}
Report.finish();
