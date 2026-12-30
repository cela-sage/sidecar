import { createHash } from "node:crypto";
import { ChannelTold } from "../../../shared/utils/channel/told.ts";
import { ChannelTool } from "../../../shared/utils/channel/tool.ts";
import { MessageTold } from "../../../shared/utils/conversation/message/told.ts";
import { MessageTool } from "../../../shared/utils/conversation/message/tool.ts";
import { Tools } from "../../../shared/utils/tool/index.ts";
import { OwnAgents } from "../team/own.ts";
import { Copies, type CopyNote, type ToldTool } from "./copy.ts";

interface ToolTold {
  name: ToldTool;
  told: { DESCRIPTION: string; INPUT: object };
}

const copyOf = ({ name, told: { DESCRIPTION, INPUT } }: ToolTold): CopyNote => {
  const text = `${DESCRIPTION}\n\nWhat it takes:\n\n${JSON.stringify(INPUT)}`;
  const hash = createHash("sha256").update(text).digest("hex");
  return { kind: `tool-${name}`, hash, text: Copies.renewed(`What your \`${name}\` tool says of itself`, text) };
};

const EVERYBODYS: CopyNote[] = [
  copyOf({ name: MessageTool.NAME, told: MessageTold }),
  copyOf({ name: ChannelTool.POST.NAME, told: ChannelTold.POST }),
  copyOf({ name: ChannelTool.READ.NAME, told: ChannelTold.READ }),
];

const copiesOf = async (key: string): Promise<CopyNote[]> => {
  const seat = await OwnAgents.seatOf(key);
  if (!seat) return EVERYBODYS;
  const own = Tools.offersFor(seat).map(({ description, inputSchema, name }) =>
    copyOf({ name, told: { DESCRIPTION: description, INPUT: inputSchema } }),
  );
  return [...EVERYBODYS, ...own];
};

const keepAll = (key: string, copies: CopyNote[]): void => {
  for (const { kind, hash } of copies) Copies.keep({ kind, key, hash });
};

const keep = async (key: string): Promise<void> => keepAll(key, await copiesOf(key));

/** Claude Code reads what a tool says of itself once per conversation, and again only after a compaction or a clear. */
const changed = async (key: string): Promise<CopyNote[]> => {
  const copies = await copiesOf(key);
  const { fresh = [], known = [] } = Object.groupBy(copies, ({ kind }) => (Copies.held(kind, key) ? "known" : "fresh"));
  keepAll(key, fresh);
  return known.filter(({ kind, hash }) => Copies.held(kind, key) !== hash);
};

export const ToolRules = { changed, keep };
