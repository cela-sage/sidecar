import type { EngineInterface } from "claude-code";

import type { LiveEntry, LiveHeard, LivePost } from "../../../shared/types/conversation/turn/live";
import { isStranger } from "../../agent";
import { Draft } from "./draft";

export interface Waiting {
  path: string;
  entry: LiveEntry;
}

const WATCHED_MS = 80;
const UNWATCHED_MS = 1000;
const AGAIN_MS = 2000;
const POST_CHARS = 2_000_000;
const WAITING_ROWS = 1000;

let waiting: Waiting[] = [];
let path = "";
let hasGap = false;
let isFirst = false;
let isDown = false;
let isDraftNew = false;
let isSending = false;
let isWatched = false;
let isDue = false;

const isHeard = (value: unknown): value is LiveHeard =>
  !!value && typeof value === "object" && "isWatched" in value && typeof value.isWatched === "boolean";

const keyOf = (transcript: string): string => (transcript.split(/[\\/]/).at(-1) ?? "").slice(0, 8);

// A post holds one conversation's rows, since a /clear moves the process to a new one with rows still waiting.
const take = (): { post: LivePost; rows: Waiting[] } | undefined => {
  if (!waiting.length && !isDraftNew && !hasGap && !isFirst) return undefined;
  const at = waiting[0]?.path ?? path;
  const rows: Waiting[] = [];
  let chars = 0;
  for (const one of waiting) {
    if (one.path !== at || chars > POST_CHARS) break;
    chars += JSON.stringify(one.entry).length;
    rows.push(one);
  }
  waiting = waiting.slice(rows.length);
  const post: LivePost = {
    path: at,
    entries: rows.map(({ entry }) => entry),
    draft: at === path && !waiting.length ? Draft.now() : [],
    ...(hasGap ? { hasGap } : {}),
    ...(isFirst ? { isFirst } : {}),
  };
  hasGap = false;
  isFirst = false;
  isDraftNew = false;
  return { post, rows };
};

async function send(
  $: EngineInterface,
  { api, post }: { api: string; post: LivePost },
): Promise<LiveHeard | undefined> {
  const reply = await $.http
    .fetch(`${api}/api/sessions/${keyOf(post.path)}/live`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(post),
    })
    .catch(() => undefined);
  if (!reply?.ok) return undefined;
  const said: unknown = JSON.parse(reply.text);
  return isHeard(said) ? said : undefined;
}

async function sendAll($: EngineInterface, api: string): Promise<void> {
  for (let next = take(); next; next = take()) {
    const { post, rows } = next;
    const heard = await send($, { api, post });
    if (heard) {
      isWatched = heard.isWatched;
      continue;
    }
    waiting = [...rows, ...waiting];
    hasGap ||= !!post.hasGap;
    isFirst ||= !!post.isFirst;
    isWatched = false;
    isDown = true;
    $.clock.after(AGAIN_MS, () => {
      isDown = false;
      void flush($, api);
    });
    break;
  }
}

export async function flush($: EngineInterface, api: string): Promise<void> {
  if (isSending || isDown) return;
  isSending = true;
  if (await isStranger($, api)) waiting = [];
  else await sendAll($, api);
  isSending = false;
}

export const Outbox = {
  add(row: Waiting): void {
    ({ path } = row);
    waiting.push(row);
    if (waiting.length <= WAITING_ROWS) return;
    waiting = [];
    hasGap = true;
  },

  begin({ path: at, hasRows }: { path: string; hasRows: boolean }): void {
    path = at;
    hasGap = hasRows;
    isFirst = true;
  },

  redraft(at: string): void {
    path = at;
    isDraftNew = true;
  },
};

// The draft grows many times a second, so what came since the last post goes out together.
export async function flushSoon($: EngineInterface, api: string): Promise<void> {
  if (isDue) return;
  isDue = true;
  $.clock.after(isWatched ? WATCHED_MS : UNWATCHED_MS, () => {
    isDue = false;
    void flush($, api);
  });
}
