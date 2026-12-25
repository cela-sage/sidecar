import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import z from "zod";
import { Film } from "../../../../lib/browser/film.ts";
import { stemOf } from "../../../../lib/file.ts";
import { PictureSheet } from "./sheet.ts";

export interface ToolCall {
  /** The file a path names, refused when it is not on the bench. */
  fileOf: (path: string) => string;
  request: Request;
  room: string;
}

const FRAMES = "frames";
const FRAMES_SAYS =
  "Takes frames out of a video, shows them to you and saves each as a PNG. Without at it gives six spread over the whole of it, so look at those first, then ask for the seconds near the one you want.";
const Frames = z.object({
  path: z.string().describe("The video's full path"),
  at: z.array(z.number().nonnegative()).min(1).max(8).optional().describe("The seconds to take a frame at"),
});

const LOOK = "look";
const LOOK_SAYS =
  "Shows a picture the way the app does, an SVG too: large and 32 pixels wide, on the dark and on the light theme.";
const Look = z.object({ path: z.string().describe("The picture's full path") });

const shown = (png: Buffer) => ({ data: png.toString("base64"), mimeType: "image/png", type: "image" as const });

const serverFor = ({ fileOf, room }: ToolCall): McpServer => {
  const server = new McpServer({ name: "sidecar", version: "1.0.0" });
  server.registerTool(FRAMES, { description: FRAMES_SAYS, inputSchema: Frames }, async ({ at, path }) => {
    const film = fileOf(path);
    const frames = await Film.frames({ at, path: film });
    const saved = frames.map(async (frame) => {
      const file = join(room, `${stemOf(film)}-${frame.at}s.png`);
      await writeFile(file, frame.png);
      return [{ text: `${frame.at} seconds in, saved as ${file}`, type: "text" as const }, shown(frame.png)];
    });
    return { content: (await Promise.all(saved)).flat() };
  });
  server.registerTool(LOOK, { description: LOOK_SAYS, inputSchema: Look }, async ({ path }) => ({
    content: [shown(await PictureSheet.of(fileOf(path)))],
  }));
  return server;
};

const answer = (call: ToolCall): Promise<Response> => createMcpHandler(() => serverFor(call)).fetch(call.request);

/** What Claude Code's own tools cannot do on a bench, served to the run over MCP. */
export const BenchTools = { NAMES: [FRAMES, LOOK], answer };
