export interface WebOpenReply {
  isNew: boolean;
  slug: string;
  url: string;
}

// The entry's own back and forward, kept in its record since the frame's history dies with the frame.
export interface WebTrail {
  at: number;
  urls: string[];
}

export interface ChromeCopy {
  canAsk: boolean;
  copiedAt?: number;
  isChromeHere: boolean;
}

export interface ChromeImport {
  isBlocked?: boolean;
  refusal?: string;
}

export type WebArrival = "push" | "reload" | "replace" | "traverse";

export interface LinkPreview {
  description?: string;
  image?: string;
  site: string;
  title?: string;
  url: string;
}
