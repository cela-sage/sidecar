import type {
  FileContent,
  FileOpenReply,
  FilePassed,
  FileSave,
  FileStat,
  SessionFiles,
  TreeListing,
} from "../types/file.ts";
import { bytes, request, route, text } from "./request.ts";

export interface FileOpen {
  base?: string;
  path: string;
  session?: string;
}

export interface FileEdit {
  base: string;
  path: string;
  text: string;
}

export const file = {
  /** What a sound is made of, by the address the server gives it out on. */
  bytes: (address: string): Promise<ArrayBuffer> => bytes(address),
  forget: async (slug: string): Promise<string> =>
    (await request<{ path: string }>(route`/api/files/${slug}`, { method: "DELETE" })).path,
  list: (key: string): Promise<SessionFiles> => request(route`/api/sessions/${key}/files`),
  open: (body: FileOpen): Promise<FileOpenReply> => request("/api/files/open", { body, method: "POST" }),
  /** What an address needs for a widget of the conversation to show its files. */
  pass: async (key: string): Promise<string> =>
    (await request<FilePassed>(route`/api/sessions/${key}/files/pass`)).pass,
  read: (key: string, path: string): Promise<FileContent> =>
    request(route`/api/sessions/${key}/files/content`, { query: { path } }),
  save: (key: string, body: FileEdit): Promise<FileSave> =>
    request(route`/api/sessions/${key}/files/content`, { body, method: "PUT" }),
  stat: (key: string, path: string): Promise<FileStat> =>
    request(route`/api/sessions/${key}/files/stat`, { query: { path } }),
  /** The words of a file by the address the server gives it out on. */
  text: (address: string): Promise<string> => text(address),
  tree: (key: string, query: { dir: string; ignored: "0" | "1" }): Promise<TreeListing | undefined> =>
    request(route`/api/sessions/${key}/tree`, { query }),
};
