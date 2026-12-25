import type {
  ArtifactDetail,
  ArtifactEditReply,
  ArtifactMeta,
  ArtifactReviewReply,
  ArtifactUpload,
} from "../types/artifact.ts";
import type { FileContent, FileSave } from "../types/file.ts";
import { request, route, statusOf, text } from "./request.ts";

export interface ArtifactEdit {
  action?: "accept" | "apply" | "revert";
  id?: string;
  path?: string;
  replacement?: string;
  selection?: string;
}

export type ArtifactReview =
  | { action: "create"; anchor: object; body: string }
  | { action: "reply"; body: string; by: string; id: string }
  | { action: "resolve"; id: string };

export const artifact = {
  edit: (slug: string, body: ArtifactEdit): Promise<ArtifactEditReply> =>
    request(route`/api/artifacts/${slug}/edit`, { body, method: "POST" }),
  list: (): Promise<ArtifactMeta[]> => request("/api/artifacts"),
  openOutside: (slug: string): Promise<void> => request(route`/api/artifacts/${slug}/outside`, { method: "POST" }),
  read: (slug: string): Promise<ArtifactDetail> => request(route`/api/artifacts/${slug}`),
  render: (slug: string, written: string): Promise<string> =>
    text(route`/api/artifacts/${slug}/render`, { body: { text: written }, method: "POST" }),
  review: (slug: string, body: ArtifactReview): Promise<ArtifactReviewReply> =>
    request(route`/api/artifacts/${slug}/review`, { body, method: "POST" }),
  save: (slug: string, body: { base: string; text: string }): Promise<FileSave> =>
    request(route`/api/artifacts/${slug}/source`, { body, method: "PUT" }),
  /** Says how the server answers a page, which a frame that stays blank can't tell. */
  status: (address: string): Promise<number> => statusOf(address),
  source: (slug: string): Promise<FileContent> => request(route`/api/artifacts/${slug}/source`),
  upload: (slug: string, image: File): Promise<ArtifactUpload> =>
    request(route`/api/artifacts/${slug}/uploads`, {
      body: image,
      headers: { "content-type": image.type },
      method: "POST",
    }),
};
