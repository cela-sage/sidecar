import { FRAMED_CHANNEL, type FramedState } from "~~/lib/web/page/protocol";

const srcOf = (src: string, theme: string): string => {
  const url = new URL(src, location.origin);
  url.searchParams.set("framed", theme);
  return `${url.pathname}${url.search}`;
};

export interface PageFrameTellOptions {
  frame?: HTMLIFrameElement;
  theme: string;
  zoom?: number;
}

const tell = ({ frame, theme, zoom = 1 }: PageFrameTellOptions): void => {
  const state: FramedState = { channel: FRAMED_CHANNEL, theme, zoom };
  frame?.contentWindow?.postMessage(state, "*");
};

export const PageFrame = { srcOf, tell };
