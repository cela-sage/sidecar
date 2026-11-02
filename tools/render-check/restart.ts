import { setTimeout as sleep } from "node:timers/promises";
import { Cdp } from "./cdp.ts";
import { launchChrome } from "./chrome.ts";
import { IsolatedServer } from "./isolated-server.ts";

interface Tab {
  id: string;
  key?: string;
  kind: string;
  automatic?: boolean;
}

const A = { key: "aaaaaaa1", name: "Isolated one" };
const B = { key: "bbbbbbb2", name: "Isolated two" };

const until = async (done: () => Promise<boolean>, ms = 20_000): Promise<boolean> => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (await done().catch(() => false)) return true;
  return false;
};

let failed = 0;
const check = (name: string, isOk: boolean, detail = ""): void => {
  console.log(`${isOk ? "pass" : "FAIL"}  ${name}${detail ? `: ${detail}` : ""}`);
  if (!isOk) failed += 1;
};

const server = await IsolatedServer.start();
const chrome = await launchChrome(1280, 900, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);

try {
  const { targetId } = await cdp.send<{ targetId: string }>("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.send<{ sessionId: string }>("Target.attachToTarget", { targetId, flatten: true });
  const page = <T>(method: string, params = {}): Promise<T> => cdp.send<T>(method, params, sessionId);
  const run = async <T>(expression: string): Promise<T> => {
    const { result } = await page<{ result: { value: T } }>("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    return result.value;
  };
  const tabs = async (): Promise<Tab[]> => (await fetch(`${server.loopback}/api/dock`)).json() as Promise<Tab[]>;
  const attached = async (key: string): Promise<boolean> => {
    const all = await tabs();
    return all.length === 1 && all[0]?.key === key && !!all[0].automatic;
  };
  const path = (): Promise<string> => run("location.pathname");
  const isCovered = (): Promise<boolean> =>
    run(`document.querySelector('[data-region="listening-stage"] [role="alert"]')?.textContent.includes('Reconnecting') ?? false`);
  const isMounted = (): Promise<boolean> => run(`!!document.querySelector('[data-region="conversation-main"]')`);
  const composer = `document.querySelector('textarea:not(.xterm-helper-textarea)')`;
  const focus = (): Promise<string> =>
    run(`document.activeElement?.closest('[data-region="dock"]') ? 'dock' : document.activeElement?.tagName ?? 'none'`);
  const shows = (marker: string): Promise<number> =>
    run(`(document.querySelector('[data-region="conversation-stage"]')?.innerText.split(${JSON.stringify(marker)}).length ?? 1) - 1`);

  const restart = async (during = (): void => {}): Promise<void> => {
    const before = await path();
    await server.down();
    check("Reconnecting covers the page", await until(isCovered, 15_000));
    check("the page stays under the cover", (await path()) === before && (await isMounted()) === before.startsWith("/c/"), before);
    during();
    await server.up();
    check("the cover lifts when the server is back", await until(async () => !(await isCovered()), 20_000));
  };

  server.add(A);
  server.add(B);
  await page("Page.enable");
  await page("Runtime.enable");
  await page("Emulation.setFocusEmulationEnabled", { enabled: true });
  await page("Page.navigate", { url: `${server.url}/manifest.webmanifest` });
  await sleep(300);
  await run(`localStorage.setItem('sc:dock-open', 'true'); localStorage.setItem('sc:dock-tool', 'terminal')`);
  await page("Page.navigate", { url: `${server.url}/c/${A.key}` });
  check("the dock attaches the conversation in front", await until(() => attached(A.key), 30_000));

  server.say(A.key, "kumquat before");
  check("a turn reaches the page", await until(async () => (await shows("kumquat before")) === 1));
  await run(`${composer}?.focus()`);
  await page("Input.insertText", { text: "my draft" });

  await restart();
  check("the page comes back on its conversation", (await path()) === `/c/${A.key}`, await path());
  check("the dock attaches again by itself", await until(() => attached(A.key)));
  await sleep(500);
  check("the draft is still there", (await run(`${composer}?.value`)) === "my draft");
  check("the keyboard is back in the composer", (await focus()) === "TEXTAREA", await focus());
  check("no turn shows twice after the stream reopens", (await shows("kumquat before")) === 1);

  server.say(A.key, "quince after");
  check("a new turn reaches the page after a restart", await until(async () => (await shows("quince after")) === 1));

  server.front(B.name);
  await sleep(2500);
  check("a Terminal moving on does not take the page off its conversation", (await path()) === `/c/${A.key}`);
  check("the dock keeps its tab", await attached(A.key));

  await until(async () => !!(await run(`!!document.querySelector('[data-region="dock"] .xterm-helper-textarea')`)));
  await run(`document.querySelector('[data-region="dock"] .xterm-helper-textarea')?.focus()`);
  check("the keyboard goes in the terminal", (await focus()) === "dock");
  await restart();
  await until(() => attached(A.key));
  check("the keyboard is back in the terminal", await until(async () => (await focus()) === "dock", 5000), await focus());

  server.front("");
  await restart(() => server.stop(A.key));
  check("a stopped conversation goes to Listening", await until(async () => (await path()) === "/"), await path());
  await sleep(1500);
  check("nothing opens a shell on the way out", !(await tabs()).length, JSON.stringify(await tabs()));

  server.front(B.name);
  check("Listening opens what a Terminal puts in front", await until(async () => (await path()) === `/c/${B.key}`), await path());
  check("and the dock attaches it", await until(() => attached(B.key)));

  server.front("");
  await restart(() => server.remove(B.key));
  check("a removed conversation goes to Listening", await until(async () => (await path()) === "/"), await path());
} finally {
  cdp.close();
  chrome.stop();
  await server.close();
}
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
