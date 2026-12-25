import { basename } from "node:path";
import { lowerFirst } from "es-toolkit";
import z from "zod";
import { FileKind } from "../../../../shared/utils/file.ts";
import { shorten } from "../../../../shared/utils/text.ts";
import type { AgentTool } from "../../model/agent.ts";

const MOST = 60;

const Input = z
  .object({ description: z.string().optional(), file_path: z.string().optional(), path: z.string().optional() })
  .catch({});
type Input = z.infer<typeof Input>;

const reading = ({ file_path: path = "" }: Input): string =>
  `${FileKind.of(path) === "image" ? "looking at" : "reading"} ${basename(path)}`;

const SAYS: Partial<Record<string, (input: Input) => string>> = {
  Bash: ({ description }) => lowerFirst(description?.replace(/\.$/, "") || "running a command"),
  Glob: () => "looking through the files",
  Grep: () => "searching the files",
  Read: reading,
  look: () => "checking how it looks",
  frames: ({ path = "" }) => `watching ${basename(path)}`,
};

/** What a tool does, as whoever waits for it reads it. */
const of = ({ input, name }: AgentTool): string => shorten(SAYS[name]?.(Input.parse(input)) ?? "on it", MOST);

export const ToolSaid = { of };
