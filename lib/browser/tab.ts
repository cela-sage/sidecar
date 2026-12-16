import z from "zod";
import { Cdp } from "./cdp.ts";
import { launchChrome } from "./chrome.ts";

const Created = z.object({ targetId: z.string() });
const Attached = z.object({ sessionId: z.string() });

export interface BrowserTab {
  cdp: Cdp;
  sessionId: string;
  stop: () => void;
}

export interface BrowserTabOptions {
  width: number;
  height: number;
  scale?: number;
}

export const openTab = async ({ width, height, scale }: BrowserTabOptions): Promise<BrowserTab> => {
  const chrome = await launchChrome({ width, height, scale, timeoutMs: 20_000 });
  try {
    const cdp = await Cdp.connect(chrome.wsUrl, 10_000);
    const created = Created.safeParse(
      await cdp.send({ method: "Target.createTarget", params: { url: "about:blank" } }),
    );
    if (!created.success) throw new Error("Chrome made no tab, so no page opened");
    const { targetId } = created.data;
    const attached = Attached.safeParse(
      await cdp.send({ method: "Target.attachToTarget", params: { flatten: true, targetId } }),
    );
    if (!attached.success) throw new Error("Chrome did not attach to its tab, so no page opened");
    const stop = (): void => {
      cdp.close();
      chrome.stop();
    };
    return { cdp, sessionId: attached.data.sessionId, stop };
  } catch (error) {
    chrome.stop();
    throw error;
  }
};
