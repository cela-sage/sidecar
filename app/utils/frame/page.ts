import { FRAMED_CHANNEL } from "~~/lib/web/page/protocol";

const srcOf = (src: string, theme: string): string => {
  const url = new URL(src, location.origin);
  url.searchParams.set("framed", theme);
  return `${url.pathname}${url.search}`;
};

export interface PageFrameTellOptions {
  frame?: HTMLIFrameElement;
  theme: string;
  /** The colour of the agent who drew what the frame holds. */
  who?: string;
  zoom?: number;
}

const tell = ({ frame, theme, who, zoom = 1 }: PageFrameTellOptions): void => {
  frame?.contentWindow?.postMessage({ channel: FRAMED_CHANNEL, theme, type: "theme", who }, "*");
  frame?.contentWindow?.postMessage({ channel: FRAMED_CHANNEL, type: "zoom", zoom }, "*");
};

export const PageFrame = { srcOf, tell };
