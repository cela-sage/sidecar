import { readFileSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import { Layers } from "../../lib/rule/layers.ts";
import { Sidecar } from "../../lib/sidecar/paths.ts";
import { PersonLayer } from "../../server/utils/person/layer.ts";
import { Voice } from "../../server/utils/personality/voice.ts";
import { ChannelTool } from "../../shared/utils/channel/tool.ts";
import { MessageTool } from "../../shared/utils/conversation/message/tool.ts";
import type { Moment } from "./moment.ts";

const Seat = z.object({ model: z.string(), effort: z.string(), role: z.string().min(1) });
export type Seat = z.infer<typeof Seat>;

const listed = (lines: string[]): string => lines.map((line) => `- ${line}`).join("\n");

/** The role file a seat starts on, with the model and effort it names. */
const seatOf = ({ seat }: Moment): Seat => {
  const [, head = "", role = ""] =
    /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(readFileSync(join(Sidecar.root(), "agents", `${seat}.md`), "utf8")) ?? [];
  const fields = Object.fromEntries(head.split("\n").map((line) => line.split(/:\s*(.*)/, 2)));
  return Seat.parse({ ...fields, role: role.trim() });
};

const layerOf = ({ voice }: Moment): string => {
  const text = PersonLayer.textOf(Voice.of({ name: voice, line: "" }));
  return Layers.blockOf({ level: "agent", of: "you", edit: "sidecar remember", text });
};

const recapOf = ({ said = [], known, jobs = {} }: Moment): string => {
  const tools = [MessageTool.NAME, ChannelTool.POST.NAME, ChannelTool.READ.NAME, ...Object.keys(jobs)].map(
    (name) => `\`${name}\``,
  );
  return [
    "This conversation was compacted. This is what you keep from it.",
    ...(said.length ? [`The last words in the chat with the user:\n${listed(said)}`] : []),
    `What you know, checked a moment ago:\n${listed(known)}`,
    `Your tools right now are ${tools.join(", ")}. What a \`sidecar\` command with no tool here would tell you is above.`,
  ].join("\n\n");
};

/** What a session start tells the agent, one text per hook, in the order Sidecar's own hooks land. */
const startOf = (moment: Moment): string[] => [
  ...["sidecar.md", "roles.md"].map((name) => readFileSync(join(Sidecar.root(), "rules", name), "utf8")),
  layerOf(moment),
  recapOf(moment),
];

export const Prompt = { seatOf, startOf };
