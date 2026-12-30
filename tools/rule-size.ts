import { readFileSync } from "node:fs";
import { RuleStore } from "../lib/rule/store.ts";
import { ChannelTold } from "../shared/utils/channel/told.ts";
import { ChannelTool } from "../shared/utils/channel/tool.ts";
import { MessageTold } from "../shared/utils/conversation/message/told.ts";
import { MessageTool } from "../shared/utils/conversation/message/tool.ts";

const MAX_TOOL_CHARS = 4_096;

const { length } = readFileSync(new URL("../rules/sidecar.md", import.meta.url), "utf8");

const TOOLS = {
  [MessageTool.NAME]: MessageTold.DESCRIPTION,
  [ChannelTool.POST.NAME]: ChannelTold.POST.DESCRIPTION,
  [ChannelTool.READ.NAME]: ChannelTold.READ.DESCRIPTION,
};

const wrong = [
  ...(length > RuleStore.MAX_CHARS
    ? [
        `rules/sidecar.md runs ${length} characters and holds ${RuleStore.MAX_CHARS}, because past 10,000 Claude Code gives the model a path and the first 2,000`,
      ]
    : []),
  ...Object.entries(TOOLS)
    .filter(([, told]) => told.length > MAX_TOOL_CHARS)
    .map(
      ([name, told]) =>
        `the \`${name}\` tool's description runs ${told.length} characters, and Claude Code cuts it after ${MAX_TOOL_CHARS}`,
    ),
];

if (wrong.length) {
  console.error(wrong.join("\n"));
  process.exit(1);
}
