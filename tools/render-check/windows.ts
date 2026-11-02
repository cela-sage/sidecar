import { setTimeout as sleep } from "node:timers/promises";
import { Cdp } from "./cdp.ts";
import { launchChrome } from "./chrome.ts";
import { IsolatedServer } from "./isolated-server.ts";
import { openPage, Report, until, type LivePage } from "./live-page.ts";

const { check } = Report;

interface Tab {
  id: string;
  key?: string;
  window?: string;
}

const A = { key: "aaaaaaa1", name: "Isolated one" };
const B = { key: "bbbbbbb2", name: "Isolated two" };
const C = { key: "ccccccc3", name: "Isolated three" };

const server = await IsolatedServer.start();
const chrome = await launchChrome(1280, 900, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);

try {
  const tabs = async (): Promise<Tab[]> => (await fetch(`${server.loopback}/api/dock`)).json() as Promise<Tab[]>;
  const keys = async (): Promise<string> =>
    (await tabs())
      .map((one) => one.key ?? "shell")
      .sort()
      .join(" ");
  const has = (wanted: string): Promise<boolean> => until(async () => (await keys()) === wanted);
  const screens = (page: LivePage): Promise<number> =>
    page.run(`document.querySelectorAll('[data-region="dock"] .xterm').length`);
  const setDock = (page: LivePage, isOpen: boolean): Promise<unknown> =>
    page.run(
      `[...document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$pinia._s.values()].find((one) => one.openShell).isOpen = ${isOpen}`,
    );

  for (const one of [A, B, C]) server.add(one);
  const { browserContextId } = await cdp.send<{ browserContextId: string }>("Target.createBrowserContext");
  const desktop = await openPage(cdp);
  const browser = await openPage(cdp, browserContextId);

  await desktop.openDocked(server.url, `/c/${A.key}`);
  check("the first window attaches its conversation", await has(A.key), await keys());
  await browser.openDocked(server.url, `/c/${B.key}`);
  check("the second window attaches its own", await has(`${A.key} ${B.key}`), await keys());
  await sleep(2500);
  check("neither window closes the other's tab", (await keys()) === `${A.key} ${B.key}`, await keys());
  check("the first window mounts only its own screen", (await screens(desktop)) === 1, String(await screens(desktop)));
  check("the second window mounts only its own screen", (await screens(browser)) === 1, String(await screens(browser)));

  await browser.go(`/c/${C.key}`);
  check("a move lets go of that window's tab only", await has(`${A.key} ${C.key}`), await keys());

  await setDock(browser, false);
  check("hiding a dock lets go of that window's tab only", await has(A.key), await keys());
  await sleep(2500);
  check("a window with its dock hidden leaves the other's tab", (await keys()) === A.key, await keys());
  await setDock(browser, true);
  check("showing it again attaches anew", await has(`${A.key} ${C.key}`), await keys());

  await browser.go(`/c/${A.key}`);
  check("both windows on one conversation share its one tab", await has(A.key), await keys());
  check("and the second window shows it", await until(async () => (await screens(browser)) === 1));
  await browser.go(`/c/${C.key}`);
  await until(async () => (await keys()).includes(C.key));
  check("the one that did not open it leaves it when it moves", await has(`${A.key} ${C.key}`), await keys());

  await cdp.send("Target.closeTarget", { targetId: browser.targetId });
  check("a window that closes lets go of its tab", await has(A.key), await keys());

  const [before] = await tabs();
  await desktop.send("Page.reload");
  const after = await until(async () => {
    const [now] = await tabs();
    return (await tabs()).length === 1 && now?.key === A.key && now.id !== before?.id;
  });
  check("a reload attaches anew and leaves one tab", after, await keys());
} finally {
  cdp.close();
  chrome.stop();
  await server.close();
}
Report.finish();
