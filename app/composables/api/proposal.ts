import type { ProjectProposal } from "~~/shared/types/project";
import { request, route } from "./request.ts";

const at = (id: string): string => route`/api/projects/proposals/${id}`;

export const proposal = {
  drop: (id: string): Promise<void> => request(at(id), { method: "DELETE" }),
  read: (id: string): Promise<ProjectProposal> => request(at(id)),
  retry: (id: string): Promise<ProjectProposal> => request(`${at(id)}/retry`, { method: "POST" }),
  setFolders: (id: string, folders: string[]): Promise<ProjectProposal> =>
    request(at(id), { body: { folders }, method: "PUT" }),
  start: (folders: string[]): Promise<ProjectProposal> =>
    request("/api/projects/proposals", { body: { folders }, method: "POST" }),
};
