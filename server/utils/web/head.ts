import { proxyFetch } from "httpxy";
import { siteAgents } from "./records.ts";
import { reachOf } from "./reach.ts";

export interface Followed {
  at: URL;
  response: Response;
}

export interface FollowOptions {
  accept: string;
  userAgent?: string;
}

const HOPS = 5;
const WAIT = 4000;

const fetchFollowing = async (start: URL, { accept, userAgent }: FollowOptions): Promise<Followed | undefined> => {
  let at = start;
  for (let hop = 0; hop <= HOPS; hop += 1) {
    const reach = await reachOf(at.hostname);
    const headers = new Headers({ accept });
    if (userAgent) headers.set("user-agent", userAgent);
    const response = await proxyFetch(
      at.origin,
      at,
      { headers, redirect: "manual" },
      {
        agent: at.protocol === "https:" ? siteAgents.https : siteAgents.http,
        changeOrigin: true,
        ssl: reach === "loopback" ? { rejectUnauthorized: false } : undefined,
        timeout: WAIT,
      },
    ).catch(() => undefined);
    const to = response?.headers.get("location");
    if (!response || response.status < 300 || response.status >= 400 || !to) return response && { at, response };
    await response.body?.cancel();
    at = new URL(to, at);
    if (at.protocol !== "http:" && at.protocol !== "https:") return undefined;
  }
  return undefined;
};

// Stops at the cap or once the head has closed, since what is read from a page never sits in its body.
const readUpTo = async (response: Response, { max, until }: { max: number; until?: string }): Promise<Uint8Array> => {
  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  const decoder = new TextDecoder();
  let tail = "";
  while (reader && size < max) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
    if (!until) continue;
    const seen = tail + decoder.decode(value, { stream: true });
    if (seen.includes(until)) break;
    tail = seen.slice(-until.length);
  }
  await reader?.cancel();
  return Buffer.concat(chunks).subarray(0, max);
};

export const PageHead = { fetchFollowing, readUpTo };
