import { MessageAttachment, type AgentMessage } from "../../../types/conversation/turn/message.ts";
import { MessageTool } from "./tool.ts";

const isInput = (input: unknown): input is { text?: unknown; attach?: unknown } =>
  typeof input === "object" && !!input && !Array.isArray(input);

// An attachment the chat can't read drops alone, so the words it came with still arrive.
const of = (tool: string, input: unknown): AgentMessage | undefined => {
  if (tool !== MessageTool.ID || !isInput(input)) return undefined;
  const text = typeof input.text === "string" ? input.text.trim() : "";
  const given: unknown[] = Array.isArray(input.attach) ? input.attach : [];
  const attached = given.flatMap((one) => MessageAttachment.safeParse(one).data ?? []);
  return text || attached.length ? { text, attached } : undefined;
};

export const AgentMessages = { TOOL: MessageTool.ID, of };
