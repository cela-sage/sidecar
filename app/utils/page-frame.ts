import { FRAMED_CHANNEL, type FramedState } from "~~/lib/web/page/protocol";

const srcOf = (src: string, theme: string): string => {
  const url = new URL(src, location.origin);
  url.searchParams.set("framed", theme);
  return `${url.pathname}${url.search}`;
};

const tell = (frame: HTMLIFrameElement | undefined, theme: string, zoom = 1): void => {
  const state: FramedState = { channel: FRAMED_CHANNEL, theme, zoom };
  frame?.contentWindow?.postMessage(state, "*");
};

export const PageFrame = { srcOf, tell };
