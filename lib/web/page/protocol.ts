import type { WebArrival } from "../../../shared/types/web.ts";
import { isObject } from "../../text.ts";
import type { FrameAnchor, FrameMark, PageBox } from "./blocks.ts";

export const CHANNEL = "sidecar-web";

export const FRAMED_CHANNEL = "sidecar-framed";

export interface FramedState {
  channel: typeof FRAMED_CHANNEL;
  theme: string;
  zoom: number;
}

export type FramedSaid = { escape: true } | { link: string } | { wheel: number };

/** A block in the page's own viewport, which the sidecar offsets by where its frame sits. */
export interface WebHit {
  height: number;
  key: string;
  label: string;
  left: number;
  path: string;
  text: string;
  top: number;
  width: number;
}

/** `end` is the last line selected, in the page's own viewport like the hit. */
export interface WebSelection {
  end: PageBox;
  hit: WebHit;
  quote: string;
}

export interface WebPage {
  icon?: string;
  title: string;
  url: string;
}

export type FindKey = "find" | "find-next" | "find-previous";

export type WebKey =
  | FindKey
  | "address"
  | "back"
  | "comment"
  | "escape"
  | "forward"
  | "full"
  | "hold"
  | "narrow"
  | "reload"
  | "release"
  | "remove"
  | "search"
  | "undo"
  | "wide";

export type AgentMessage =
  | { type: "busy"; busy: boolean }
  | { type: "down"; url: string }
  | { type: "key"; key: WebKey }
  | { type: "layout"; anchors: FrameAnchor[]; hot?: WebHit; marks: FrameMark[]; picked?: WebHit }
  | { type: "link"; url?: string }
  | { type: "page"; how: WebArrival; page: WebPage }
  | { type: "pick"; hit: WebHit }
  | { type: "ready" }
  | { type: "select"; selection?: WebSelection };

export type SidecarMessage =
  | { type: "arm"; armed: boolean }
  | { type: "clear" }
  | { type: "hello" }
  | { type: "step"; by: -1 | 1; to: string }
  | { type: "theme"; theme: string }
  | { type: "wide"; wide: boolean };

export type Envelope<T> = T & { channel: typeof CHANNEL };

export const isEnvelope = <T>(value: unknown): value is Envelope<T> => isObject(value) && value.channel === CHANNEL;
