import type { AttachedFile } from "~~/shared/types/file";
import { request } from "./request.ts";

export const attachment = {
  upload: (file: File): Promise<AttachedFile> =>
    request("/api/uploads", {
      body: file,
      headers: { "content-type": file.type || "application/octet-stream" },
      method: "POST",
      query: { name: file.name },
    }),
};
