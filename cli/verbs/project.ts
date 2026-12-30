import { resolve } from "node:path";
import { Refusal } from "../../lib/refusal.ts";
import { filled } from "../../shared/utils/filled.ts";
import { Args } from "../args.ts";
import { ServerCall } from "../client.ts";

const USAGE = `usage: sidecar project new
       sidecar project onboard <key> [--told "<the user's words>"]
       sidecar project remove <key> --reason "<why>"
       sidecar project rename|tag|icon|draw|image|color|lead|voice <key> "<value>"
       sidecar project folder <key> [--add <path> | --remove <path> | --remove <old> --add <new>]`;

const FIELDS = new Map([
  ["rename", "name"],
  ...["tag", "icon", "draw", "image", "color", "lead", "voice"].map((name): [string, string] => [name, name]),
]);

const run = async (argv: string[]): Promise<number> => {
  const { positionals, values } = Args.read(argv, { text: ["add", "reason", "remove", "told"] });
  const [verb = "", project, value] = positionals;
  if (verb === "new") return ServerCall.tool("project", { do: verb });
  if (!project) throw new Refusal(USAGE, 2);
  const { add, reason, remove, told } = values;
  if (verb === "remove") return ServerCall.tool("project", { do: verb, project, ...filled({ reason }) });
  if (verb === "onboard") return ServerCall.tool("project", { do: verb, project, ...filled({ told }) });
  if (verb === "folder" && !add && !remove) return ServerCall.tool("project", { do: "folders", project });
  const change = { do: "change", project };
  if (verb === "folder")
    return ServerCall.tool("project", {
      ...change,
      ...filled({ add: add && resolve(add), remove: remove && resolve(remove) }),
    });
  const field = FIELDS.get(verb);
  if (!field || !value) throw new Refusal(USAGE, 2);
  return ServerCall.tool("project", { ...change, [field]: verb === "image" ? resolve(value) : value });
};

export const ProjectCommand = { run };
