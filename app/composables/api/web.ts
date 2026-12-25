import type { LinkPreview, WebOpenReply, WebTrail } from "~~/shared/types/web";
import { request, route } from "./request.ts";

export interface WebOpen {
  reuse: boolean;
  session?: string;
  url: string;
}

export interface WebPlace {
  title: string;
  trail: WebTrail;
  url: string;
}

/** A Web artifact's own record, kept whole so an undo puts back what the removal took. */
export type WebRecord = Record<string, unknown>;

export const web = {
  move: (slug: string, body: WebPlace): Promise<void> => request(route`/api/web/${slug}`, { body, method: "PATCH" }),
  open: (body: WebOpen): Promise<WebOpenReply> => request("/api/web", { body, method: "POST" }),
  preview: (url: string, from?: string): Promise<LinkPreview | undefined> =>
    request("/api/web/preview", { query: { from, url } }),
  putBack: (slug: string, body: WebRecord): Promise<void> => request(route`/api/web/${slug}`, { body, method: "PUT" }),
  remove: (slug: string): Promise<WebRecord> => request(route`/api/web/${slug}`, { method: "DELETE" }),
};
