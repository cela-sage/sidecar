import type { AttachedFile } from "../types/file.ts";
import { request } from "./request.ts";

export const attachment = {
  point: (path: string): Promise<AttachedFile> => request("/api/uploads/original", { body: { path }, method: "POST" }),
  upload: (file: File): Promise<AttachedFile> =>
    request("/api/uploads", {
      body: file,
      headers: { "content-type": file.type || "application/octet-stream" },
      method: "POST",
      query: { name: file.name },
    }),
};
