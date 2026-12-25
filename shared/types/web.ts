export interface WebOpenReply {
  /** Made by this open, rather than an artifact of the conversation already showing the address. */
  isNew: boolean;
  slug: string;
  url: string;
}

// The entry's own back and forward, kept in its record since the frame's history dies with the frame.
export interface WebTrail {
  at: number;
  urls: string[];
}

/** What Sidecar holds of the user's Chrome, as the shell knows it. */
export interface ChromeCopy {
  /** Whether a page that wants a sign-in may still ask for the cookies, which it does until one yes or one no. */
  canAsk: boolean;
  copiedAt?: number;
  isChromeHere: boolean;
}

export type WebArrival = "push" | "reload" | "replace" | "traverse";

export interface LinkPreview {
  description?: string;
  image?: string;
  site: string;
  title?: string;
  url: string;
}
