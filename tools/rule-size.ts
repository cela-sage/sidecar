import { readFileSync } from "node:fs";
import { uniqBy } from "es-toolkit";
import { RuleStore } from "../lib/rule/store.ts";
import { QaSeat } from "../shared/utils/qa.ts";
import { ChannelTold } from "../shared/utils/channel/told.ts";
import { ChannelTool } from "../shared/utils/channel/tool.ts";
import { MessageTold } from "../shared/utils/conversation/message/told.ts";
import { MessageTool } from "../shared/utils/conversation/message/tool.ts";
import { Tools } from "../shared/utils/tool/index.ts";
import { Role } from "../shared/types/workstream/state.ts";

const MAX_TOOL_CHARS = 4_096;

const files = ["sidecar.md", "roles.md"].map((name) => ({
  name,
  length: readFileSync(new URL(`../rules/${name}`, import.meta.url), "utf8").length,
}));

const SEATS = [...Role.map((role) => ({ role })), { role: "IC", agent: QaSeat.AGENT } as const];

const told = [
  { name: MessageTool.NAME, description: MessageTold.DESCRIPTION },
  { name: ChannelTool.POST.NAME, description: ChannelTold.POST.DESCRIPTION },
  { name: ChannelTool.READ.NAME, description: ChannelTold.READ.DESCRIPTION },
  ...SEATS.flatMap(Tools.offersFor),
];

const wrong = [
  ...files
    .filter(({ length }) => length > RuleStore.MAX_CHARS)
    .map(
      ({ length, name }) =>
        `rules/${name} runs ${length} characters and holds ${RuleStore.MAX_CHARS}, because past 10,000 a page of the start hook cuts it in two`,
    ),
  ...uniqBy(
    told.filter(({ description }) => description.length > MAX_TOOL_CHARS),
    ({ description }) => description,
  ).map(
    ({ name, description }) =>
      `the \`${name}\` tool's description runs ${description.length} characters, and Claude Code cuts it after ${MAX_TOOL_CHARS}`,
  ),
];

if (wrong.length) {
  console.error(wrong.join("\n"));
  process.exit(1);
}
