import { MessageAttachment, type AgentMessage } from "../../../types/conversation/turn/message.ts";
import { MessageTool } from "./tool.ts";

const isInput = (input: unknown): input is { text?: unknown; attach?: unknown; react?: unknown } =>
  typeof input === "object" && !!input && !Array.isArray(input);

// An attachment the chat can't read drops alone, so the words it came with still arrive. A message that only reacts
// holds nothing to draw, and still tells that the words after it are no answer.
const of = (tool: string, input: unknown): AgentMessage | undefined => {
  if (tool !== MessageTool.ID || !isInput(input)) return undefined;
  const text = typeof input.text === "string" ? input.text.trim() : "";
  const given: unknown[] = Array.isArray(input.attach) ? input.attach : [];
  const attached = given.flatMap((one) => MessageAttachment.safeParse(one).data ?? []);
  const isReaction = Array.isArray(input.react) && input.react.length > 0;
  return text || attached.length || isReaction ? { text, attached } : undefined;
};

export const AgentMessages = { TOOL: MessageTool.ID, of };
