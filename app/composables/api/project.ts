import type { ProjectChief } from "~~/server/utils/project/chief";
import type { ProjectCreated, ProjectEdit } from "~~/server/utils/project/edit";
import type { ScopeWriter } from "~~/server/utils/project/proposal/scope";
import type { VoiceWriter } from "~~/server/utils/project/voices";
import type z from "zod";
import type { FolderScan } from "~~/shared/types/project";
import type { Project } from "~~/shared/types/workstream/state";
import { request, route } from "./request.ts";

type Lines = ReadableStream<Uint8Array>;

export interface Streaming<Asked extends z.ZodType> {
  asked: z.input<Asked>;
  signal: AbortSignal;
}

const lines = (path: string, { asked, signal }: { asked: object; signal: AbortSignal }): Promise<Lines> =>
  request(path, { body: asked, method: "POST", responseType: "stream", signal });

export const project = {
  ask: (options: Streaming<typeof ProjectChief.Asked>): Promise<Lines> => lines("/api/projects/ask", options),
  create: (body: z.input<typeof ProjectEdit.Created>): Promise<ProjectCreated> =>
    request("/api/projects", { body, method: "POST" }),
  find: async (body: { folders: string[]; text: string }): Promise<string> =>
    (await request<{ path: string }>("/api/projects/find", { body, method: "POST" })).path,
  isCheckout: async (): Promise<boolean> =>
    (await request<{ isCheckout: boolean }>("/api/projects/install")).isCheckout,
  list: (): Promise<Project[]> => request("/api/projects"),
  save: (key: string, body: Omit<Project, "folder" | "key">): Promise<Project> =>
    request(route`/api/projects/${key}`, { body, method: "PUT" }),
  scan: (paths: string[]): Promise<FolderScan[]> => request("/api/projects/scan", { body: { paths }, method: "POST" }),
  scope: (options: Streaming<typeof ScopeWriter.Asked>): Promise<Lines> => lines("/api/projects/scope", options),
  voices: (options: Streaming<typeof VoiceWriter.Asked>): Promise<Lines> => lines("/api/projects/voices", options),
};
