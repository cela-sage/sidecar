import type { LinkPreview } from "../../../shared/types/web.ts";
import { Reach } from "../../../lib/web/reach.ts";
import { Html } from "../html.ts";
import { PageHead } from "./head.ts";
import { reachOf } from "./reach.ts";

export interface PreviewInput {
  url: URL;
  /** Sidecar browser's own, so the site answers the lookup as it would that browser's tab. */
  userAgent?: string;
}

interface Kept {
  preview: Promise<LinkPreview | undefined>;
  until: number;
}

const HEAD_MAX = 512 * 1024;
const HIT_FOR = 30 * 60 * 1000;
const MISS_FOR = 60 * 1000;
const KEPT_MAX = 256;

const kept = new Map<string, Kept>();

// An image from a host closer to this machine than its page would let a remote page make Sidecar reach it.
const imageOf = async (raw: string | undefined, page: URL): Promise<string | undefined> => {
  if (!raw || !URL.canParse(raw, page)) return undefined;
  const image = new URL(raw, page);
  if (image.protocol !== "http:" && image.protocol !== "https:") return undefined;
  const [own, at] = await Promise.all([reachOf(page.hostname), reachOf(image.hostname)]);
  return Reach.rank[at] > Reach.rank[own] ? undefined : image.href;
};

const lookUp = async ({ url, userAgent }: PreviewInput): Promise<LinkPreview | undefined> => {
  const got = await PageHead.fetchFollowing(url, { accept: "text/html,application/xhtml+xml", userAgent });
  const declared = got?.response.headers.get("content-type") ?? "";
  if (!got?.response.ok || (declared && !declared.includes("html"))) {
    await got?.response.body?.cancel();
    return undefined;
  }
  const head = await PageHead.readUpTo(got.response, { max: HEAD_MAX, until: "</head>" });
  const page = Html.read(new TextDecoder().decode(head));
  const meta = new Map<string, string>();
  for (const tag of Html.elementsIn(page, "meta")) {
    const key = (Html.attributeOf(tag, "property") || Html.attributeOf(tag, "name") || "").toLowerCase();
    const content = Html.attributeOf(tag, "content")?.trim();
    if (key && content && !meta.has(key)) meta.set(key, content);
  }
  const title = meta.get("og:title") || meta.get("twitter:title") || Html.titleOf(page);
  const description = meta.get("og:description") || meta.get("twitter:description") || meta.get("description");
  if (!title && !description) return undefined;
  return {
    description,
    image: await imageOf(meta.get("og:image") || meta.get("og:image:url") || meta.get("twitter:image"), got.at),
    site: meta.get("og:site_name") || got.at.hostname.replace(/^www\./, ""),
    title: title || undefined,
    url: got.at.href,
  };
};

export const linkPreview = ({ url, userAgent }: PreviewInput): Promise<LinkPreview | undefined> => {
  const held = kept.get(url.href);
  if (held && held.until > Date.now()) return held.preview;
  if (kept.size >= KEPT_MAX) kept.delete(kept.keys().next().value ?? "");
  const preview = lookUp({ url, userAgent }).catch(() => undefined);
  const entry: Kept = { preview, until: Date.now() + MISS_FOR };
  kept.set(url.href, entry);
  void keepFor(entry);
  return preview;
};

const keepFor = async (entry: Kept): Promise<void> => {
  const found = await entry.preview;
  entry.until = Date.now() + (found ? HIT_FOR : MISS_FOR);
};
