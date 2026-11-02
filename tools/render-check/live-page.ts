import { setTimeout as sleep } from "node:timers/promises";
import type { Cdp } from "./cdp.ts";

export interface LivePage {
  targetId: string;
  send: <T>(method: string, params?: object) => Promise<T>;
  run: <T>(expression: string) => Promise<T>;
  path: () => Promise<string>;
  go: (to: string) => Promise<unknown>;
  openDocked: (origin: string, path: string) => Promise<void>;
}

export const until = async (done: () => Promise<boolean>, ms = 20_000): Promise<boolean> => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (await done().catch(() => false)) return true;
  return false;
};

let failed = 0;

const check = (name: string, isOk: boolean, detail = ""): void => {
  console.log(`${isOk ? "pass" : "FAIL"}  ${name}${detail ? `: ${detail}` : ""}`);
  if (!isOk) failed += 1;
};

const finish = (): never => {
  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
};

export const Report = { check, finish };

export const openPage = async (cdp: Cdp, browserContextId?: string): Promise<LivePage> => {
  const { targetId } = await cdp.send<{ targetId: string }>("Target.createTarget", {
    url: "about:blank",
    ...(browserContextId ? { browserContextId } : {}),
  });
  const { sessionId } = await cdp.send<{ sessionId: string }>("Target.attachToTarget", { targetId, flatten: true });
  const send = <T>(method: string, params: object = {}): Promise<T> => cdp.send<T>(method, { ...params }, sessionId);
  const run = async <T>(expression: string): Promise<T> => {
    const { result } = await send<{ result: { value: T } }>("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    return result.value;
  };
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
  return {
    targetId,
    send,
    run,
    path: () => run("location.pathname"),
    go: (to) =>
      run(`document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$router.push(${JSON.stringify(to)})`),
    openDocked: async (origin, path) => {
      await send("Page.navigate", { url: `${origin}/manifest.webmanifest` });
      await sleep(300);
      await run(`localStorage.setItem('sc:dock-open', 'true'); localStorage.setItem('sc:dock-tool', 'terminal')`);
      await send("Page.navigate", { url: `${origin}${path}` });
    },
  };
};
