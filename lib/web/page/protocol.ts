import type { CellRun } from "../../../shared/types/notebook.ts";
import type { PageElement } from "../../../shared/types/pick.ts";
import type { WebArrival } from "../../../shared/types/web.ts";
import { isObject } from "../../text.ts";
import type { FrameAnchor, FrameMark } from "./marks.ts";
import type { PageBox } from "./selection.ts";

export const CHANNEL = "sidecar-web";

export const FRAMED_CHANNEL = "sidecar-framed";

export type FramedTold =
  | { type: "arm"; armed: boolean }
  | { type: "cell"; count?: number; html?: string; key: string; run: CellRun }
  | { type: "find"; forward: boolean; fresh: boolean; query: string }
  | { type: "find-stop"; clear: boolean }
  | { type: "held"; hit?: { path: string; text: string } }
  | { type: "hello"; fit: boolean }
  | { type: "inset"; px: number }
  | { type: "scroll"; x: number; y: number }
  | { type: "theme"; theme: string }
  | { type: "wide"; wide: boolean }
  | { type: "zoom"; zoom: number };

/** A block in the page's own viewport, which Sidecar offsets by where its frame sits. */
export interface WebHit {
  height: number;
  key: string;
  label: string;
  left: number;
  name: string;
  path: string;
  text: string;
  top: number;
  width: number;
}

export interface WebOutline {
  height: number;
  id: string;
  left: number;
  name: string;
  top: number;
  width: number;
}

export interface OutlineAsk {
  id: string;
  selector: string;
}

/** `end` is the last line selected, in the page's own viewport like the hit. */
export interface WebSelection {
  end: PageBox;
  hit: WebHit;
  quote: string;
}

export interface WebPage {
  icon?: string;
  /** Whether the page wants a sign-in, as a login form or a refusal does. */
  isSignIn?: boolean;
  title: string;
  url: string;
}

export type FindKey = "find" | "find-next" | "find-previous";

export const WEB_KEYS = [
  "address",
  "back",
  "comment",
  "escape",
  "find",
  "find-next",
  "find-previous",
  "forward",
  "full",
  "hold",
  "narrow",
  "prompt",
  "reload",
  "release",
  "remove",
  "search",
  "undo",
  "wide",
] as const;

export type WebKey = (typeof WEB_KEYS)[number];

export type AgentMessage =
  | { type: "busy"; busy: boolean }
  | { type: "down"; url: string }
  | { type: "key"; key: WebKey }
  | { type: "layout"; anchors: FrameAnchor[]; hot?: WebHit; marks: FrameMark[]; outlines: WebOutline[] }
  | { type: "link"; url?: string }
  | { type: "page"; how: WebArrival; page: WebPage }
  | { type: "pick"; element: PageElement; hit: WebHit }
  | { type: "ready" }
  | { type: "select"; selection?: WebSelection };

export type SidecarMessage =
  | { type: "arm"; armed: boolean }
  | { type: "hello" }
  | { type: "outline"; picks: OutlineAsk[] }
  | { type: "step"; by: -1 | 1; to: string }
  | { type: "theme"; theme: string }
  | { type: "wide"; wide: boolean };

export type Envelope<T> = T & { channel: typeof CHANNEL };

export const isEnvelope = <T>(value: unknown): value is Envelope<T> => isObject(value) && value.channel === CHANNEL;
