import { randomBytes } from "node:crypto";
import { Agent as HttpAgent } from "node:http";
import { Agent as HttpsAgent } from "node:https";
import { dirname, join } from "node:path";
import { getDomainWithoutSuffix } from "tldts";
import z from "zod";
import type { WebTrail } from "../../../shared/types/web.ts";
import { Trail } from "../../../shared/utils/web.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { Documents } from "../../db/documents.ts";
import { isObject } from "../../../lib/text.ts";

const KIND = "web";

// A web artifact lives in the database, and the file path it had before stays its path everywhere an artifact has one.
export interface WebRecord {
  /** The address it was opened on, which a link or the CLI opening that address again finds it by. */
  opened?: string;
  slug: string;
  threads: unknown[];
  title?: string;
  trail?: WebTrail;
  updated: string;
  /** The page it shows now, on whichever site it has gone to. */
  url: string;
  v: 2;
}

export interface OpenedRecord {
  isNew: boolean;
  record: WebRecord;
}

const NAME_MAX = 24;
const webHome = (): string => {
  return join(Sidecar.home(), "web");
};

export const recordPath = (slug: string): string => {
  return join(webHome(), `${slug}.json`);
};

export const isWebRecord = (path: string): boolean => {
  return dirname(path) === webHome() && path.endsWith(".json");
};

// Node gives up on each address after 250ms, which no connect beats on a slow link, so every site would read as down.
const PATIENT = { autoSelectFamilyAttemptTimeout: 5000, keepAlive: true, maxFreeSockets: 64, maxSockets: 256 };
export const siteAgents = { http: new HttpAgent(PATIENT), https: new HttpsAgent(PATIENT) };

const webSlug = (url: URL): string => {
  const name = (getDomainWithoutSuffix(url.hostname) || url.hostname)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, NAME_MAX)
    .replace(/-+$/, "");
  return `${name || "site"}${url.port ? `-${url.port}` : ""}-${randomBytes(3).toString("hex")}`;
};

const SLUG = /^[a-z0-9-]+$/;

// The hash only scrolls, so an address with one is the page without it.
const addressOf = (href: string): string => {
  const at = new URL(href);
  return `${at.origin}${at.pathname}${at.search}`;
};

// A thread from when an entry was one site kept only its path, which was always on the entry's own origin.
const placed = (thread: unknown, origin: string): unknown => {
  if (!isObject(thread)) return thread;
  const { anchor } = thread;
  if (!isObject(anchor) || typeof anchor.page !== "string" || !anchor.page.startsWith("/")) return thread;
  return { ...thread, anchor: { ...anchor, page: `${origin}${anchor.page}` } };
};

const recordOf = (rec: unknown): WebRecord | undefined => {
  if (!isObject(rec)) return undefined;
  if (typeof rec.slug !== "string" || !SLUG.test(rec.slug)) return undefined;
  if (typeof rec.url !== "string" || !URL.canParse(rec.url)) return undefined;
  const threads = Array.isArray(rec.threads) ? rec.threads : [];
  const origin = new URL(rec.url).origin;
  return {
    opened: typeof rec.opened === "string" && URL.canParse(rec.opened) ? rec.opened : undefined,
    slug: rec.slug,
    threads: rec.v === 2 ? threads : threads.map((thread) => placed(thread, origin)),
    title: typeof rec.title === "string" && rec.title ? rec.title : undefined,
    trail: Trail.of(rec.trail),
    updated: typeof rec.updated === "string" ? rec.updated : "",
    url: rec.url,
    v: 2,
  };
};

export const readRecord = (slug: string): WebRecord | undefined => {
  return SLUG.test(slug) ? recordOf(Documents.get({ kind: KIND, key: slug, schema: z.unknown() })) : undefined;
};

export const listRecords = (): WebRecord[] => {
  return Documents.all(KIND, z.unknown()).flatMap(({ value }) => recordOf(value) ?? []);
};

export const writeRecord = (record: WebRecord): void => {
  Documents.put({ kind: KIND, key: record.slug, value: record, at: Date.parse(record.updated) || Date.now() });
};

export interface OpenRecordOptions {
  /** Artifacts that may be reused, a conversation's own, so a link opened again lands on the tab already showing it. */
  reuse?: string[];
  title?: string;
  url: URL;
}

export interface FindRecordOptions {
  among: string[];
  url: URL;
}

// A tab that has since gone to another page still holds the address it was opened on.
export const findRecord = ({ among, url }: FindRecordOptions): WebRecord | undefined => {
  const at = addressOf(url.href);
  return among
    .map(readRecord)
    .find((one) => !!one && (addressOf(one.url) === at || (!!one.opened && addressOf(one.opened) === at)));
};

/** A new web artifact, a tab of its own, unless one in reuse already shows or was opened on the address. */
export const openRecord = ({ reuse = [], title, url }: OpenRecordOptions): OpenedRecord => {
  const held = findRecord({ among: reuse, url });
  const now = new Date().toISOString();
  if (held) {
    const moved = addressOf(held.url) !== addressOf(url.href);
    const record: WebRecord = moved
      ? {
          ...held,
          trail: Trail.arrive(held.trail ?? { at: 0, urls: [] }, { how: "push", url: url.href }),
          updated: now,
          url: url.href,
        }
      : held;
    if (moved) writeRecord(record);
    return { isNew: false, record };
  }
  const record: WebRecord = {
    opened: url.href,
    slug: webSlug(url),
    threads: [],
    ...filled({ title }),
    updated: now,
    url: url.href,
    v: 2,
  };
  writeRecord(record);
  return { isNew: true, record };
};

export interface PageUpdate {
  title?: string;
  trail?: WebTrail;
  url: URL;
}

/** Where the artifact's page went, so the list and a reopen land where the person left off. */
export const updateRecord = (slug: string, { title, trail, url }: PageUpdate): WebRecord | undefined => {
  const held = readRecord(slug);
  if (!held) return undefined;
  const record: WebRecord = {
    ...held,
    title: title || held.title,
    trail: trail ?? held.trail,
    updated: new Date().toISOString(),
    url: url.href,
  };
  writeRecord(record);
  return record;
};

/** Deletes the artifact and its threads; the session every artifact shares stays. */
export const removeRecord = (slug: string): WebRecord | undefined => {
  const gone = readRecord(slug);
  if (!gone) return undefined;
  Documents.drop(KIND, slug);
  return gone;
};

export const restoreRecord = (raw: unknown): WebRecord | undefined => {
  const back = recordOf(raw);
  if (back) writeRecord(back);
  return back;
};
