import { setTimeout as sleep } from "node:timers/promises";
import type { Cdp } from "./cdp.ts";

export interface LivePage {
  targetId: string;
  send: <T>(method: string, params?: object) => Promise<T>;
  run: <T>(expression: string) => Promise<T>;
  path: () => Promise<string>;
  go: (to: string) => Promise<unknown>;
  openDocked: (origin: string, path: string, tool?: "terminal" | "run" | "claude") => Promise<void>;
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

// A frame of another origin hides its document from the page, so it is read through a target of its own.
export const watchFrames = async (cdp: Cdp, page: LivePage): Promise<<T>(expression: string) => Promise<T[]>> => {
  const targets = new Set<string>();
  cdp.on("Target.attachedToTarget", ({ sessionId, targetInfo }) => {
    if ((targetInfo as { type: string }).type === "iframe") targets.add(sessionId as string);
  });
  cdp.on("Target.detachedFromTarget", ({ sessionId }) => targets.delete(sessionId as string));
  await page.send("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
  return async <T>(expression: string): Promise<T[]> => {
    const values: T[] = [];
    for (const id of targets) {
      const evaluated = cdp.send<{ result: { value: T } }>("Runtime.evaluate", { expression, returnByValue: true }, id);
      const got = await evaluated.catch(() => undefined);
      if (got) values.push(got.result.value);
    }
    return values;
  };
};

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
    openDocked: async (origin, path, tool = "claude") => {
      await send("Page.navigate", { url: `${origin}/manifest.webmanifest` });
      await sleep(300);
      await run(`localStorage.setItem('sc:dock-open', 'true'); localStorage.setItem('sc:dock-tool', '${tool}')`);
      await send("Page.navigate", { url: `${origin}${path}` });
    },
  };
};
