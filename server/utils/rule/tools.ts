import { createHash } from "node:crypto";
import { ChannelTold } from "../../../shared/utils/channel/told.ts";
import { ChannelTool } from "../../../shared/utils/channel/tool.ts";
import { MessageTold } from "../../../shared/utils/conversation/message/told.ts";
import { MessageTool } from "../../../shared/utils/conversation/message/tool.ts";
import { Copies, type CopyKind, type CopyNote } from "./copy.ts";

interface ToolTold {
  kind: CopyKind;
  name: string;
  told: { DESCRIPTION: string; INPUT: object };
}

const copyOf = ({ kind, name, told: { DESCRIPTION, INPUT } }: ToolTold): CopyNote => {
  const text = `${DESCRIPTION}\n\nWhat it takes:\n\n${JSON.stringify(INPUT)}`;
  const hash = createHash("sha256").update(text).digest("hex");
  return { kind, hash, text: Copies.renewed(`What your \`${name}\` tool says of itself`, text) };
};

const TOOLS: CopyNote[] = [
  copyOf({ kind: "tool-message", name: MessageTool.NAME, told: MessageTold }),
  copyOf({ kind: "tool-post", name: ChannelTool.POST.NAME, told: ChannelTold.POST }),
  copyOf({ kind: "tool-channel", name: ChannelTool.READ.NAME, told: ChannelTold.READ }),
];

const keep = (key: string): void => {
  for (const { kind, hash } of TOOLS) Copies.keep({ kind, key, hash });
};

/** Claude Code reads what a tool says of itself once per conversation, and again only after a compaction or a clear. */
const changed = (key: string): CopyNote[] => TOOLS.filter(({ kind, hash }) => Copies.held(kind, key) !== hash);

export const ToolRules = { changed, keep };
