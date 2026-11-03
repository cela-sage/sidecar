import { execFile } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { Cdp } from "./cdp.ts";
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
const run = promisify(execFile);
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("CLAUDE")));

const status = async (key: string): Promise<string | undefined> => {
  const sessions = (await (await fetch(`${server.loopback}/api/sessions`)).json()) as { key: string; status?: string }[];
  return sessions.find((one) => one.key === key)?.status;
};

const start = async (): Promise<string> => {
  const started = await run(server.claude, ["--bg", "--name", "[Cela] IC question", "--", "Reply with ok."], {
    cwd: server.cwd,
    env,
    timeout: 60_000,
  });
  const [key] = started.stdout.replace(/\x1b\[[0-9;]*m/g, "").match(/\b[0-9a-f]{8}\b/) ?? [];
  if (!key) throw new Error(`claude --bg printed no key: ${started.stdout}`);
  if (!(await until(async () => (await status(key)) === "idle", 60_000))) throw new Error(`${key} never answered`);
  return key;
};

const transcript = (key: string): string => {
  const dir = join(server.config, "projects");
  return readdirSync(dir)
    .flatMap((slug) =>
      readdirSync(join(dir, slug))
        .filter((name) => name.startsWith(key))
        .map((name) => readFileSync(join(dir, slug, name), "utf8")),
    )
    .join("");
};

const say = (key: string, text: string): Promise<Response> =>
  fetch(`${server.loopback}/api/sessions/${key}/message`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
  });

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
  const key = await start();
  await page.openDocked(server.url, `/c/${key}`);

  model.callNext({ name: "AskUserQuestion", input: asked(false, "Which color first?") });
  await say(key, "ask me one");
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
    await until(async () => transcript(key).includes("teal, from my own words"), 20_000),
  );
  await until(async () => (await status(key)) === "idle", 20_000);

  model.callNext({ name: "AskUserQuestion", input: asked(true, "Which colors second?") });
  await say(key, "ask me several");
  check("a multi-select question draws", await isOpen());
  await press("Red");
  await type("amber");
  check("Enter sends the picks with the typed answer", await isShut());
  check(
    "the model reads both",
    await until(async () => transcript(key).includes("Red, amber"), 20_000),
  );
  await until(async () => (await status(key)) === "idle", 20_000);

  model.callNext({ name: "Bash", input: { command: "rm -f never-there-at-all", description: "Remove a file" } });
  await say(key, "run something");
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
