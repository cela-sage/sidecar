import type { ProjectChief } from "../../server/utils/project/chief.ts";
import type { ProjectCreated, ProjectEdit } from "../../server/utils/project/edit.ts";
import type { OutfitWriter } from "../../server/utils/project/outfits.ts";
import type { ScopeWriter } from "../../server/utils/project/proposal/scope.ts";
import type { SetUpTalk } from "../../server/utils/project/proposal/talk.ts";
import type { VoiceWriter } from "../../server/utils/project/voices.ts";
import type z from "zod";
import type { FolderScan } from "../types/project.ts";
import type { Project } from "../types/workstream/state.ts";
import { lines, request, route, type Lines, type Streaming } from "./request.ts";

export const project = {
  ask: (options: Streaming<z.input<typeof ProjectChief.Asked>>): Promise<Lines> => lines("/api/projects/ask", options),
  create: (body: z.input<typeof ProjectEdit.Created>): Promise<ProjectCreated> =>
    request("/api/projects", { body, method: "POST" }),
  find: async (body: { folders: string[]; text: string }): Promise<string> =>
    (await request<{ path: string }>("/api/projects/find", { body, method: "POST" })).path,
  /** The favicon or logo the folders hold. */
  logo: async (folders: string[], signal: AbortSignal): Promise<string | undefined> =>
    (await request<{ path?: string }>("/api/projects/logo", { body: { folders }, method: "POST", signal })).path,
  /** Hands Chief of Staff what was said while the project was set up. */
  keepTalk: (key: string, talk: z.input<typeof SetUpTalk.Said>[]): Promise<void> =>
    request(route`/api/projects/${key}/talk`, { body: { talk }, method: "POST" }),
  list: (): Promise<Project[]> => request("/api/projects"),
  outfits: (options: Streaming<z.input<typeof OutfitWriter.Asked>>): Promise<Lines> =>
    lines("/api/projects/outfits", options),
  save: (key: string, body: Omit<Project, "folder" | "key">): Promise<Project> =>
    request(route`/api/projects/${key}`, { body, method: "PUT" }),
  scan: (paths: string[]): Promise<FolderScan[]> => request("/api/projects/scan", { body: { paths }, method: "POST" }),
  scope: (options: Streaming<z.input<typeof ScopeWriter.Asked>>): Promise<Lines> =>
    lines("/api/projects/scope", options),
  voices: (options: Streaming<z.input<typeof VoiceWriter.Asked>>): Promise<Lines> =>
    lines("/api/projects/voices", options),
};
