import { MessageAsk, MessageAttachment, type AgentMessage } from "../../../types/conversation/turn/message.ts";
import { oneLine } from "../../text.ts";
import { MessageTool } from "./tool.ts";

interface Said {
  text?: unknown;
  ask?: unknown;
}

const isInput = (input: unknown): input is Said & { attach?: unknown; react?: unknown } =>
  typeof input === "object" && !!input && !Array.isArray(input);

/** The words of a message, with the question it asks as the card the user presses under them. */
const textOf = ({ text, ask }: Said): string => {
  const words = typeof text === "string" ? text.trim() : "";
  const asked = MessageAsk.safeParse(ask).data;
  if (!asked) return words;
  const choices = asked.choices.map((one) => `- ${oneLine(one)}`).join("\n");
  const opened = asked.id ? `::question{id="${asked.id}"}` : "::question";
  const question = asked.question ? `${oneLine(asked.question)}\n\n` : "";
  return [words, `${opened}\n${question}${choices}\n::`].filter(Boolean).join("\n\n");
};

// An attachment the chat can't read drops alone, so the words it came with still arrive. A message that only reacts
// holds nothing to draw, and still tells that the words after it are no answer.
const of = (tool: string, input: unknown): AgentMessage | undefined => {
  if (tool !== MessageTool.ID || !isInput(input)) return undefined;
  const text = textOf(input);
  const given: unknown[] = Array.isArray(input.attach) ? input.attach : [];
  const attached = given.flatMap((one) => MessageAttachment.safeParse(one).data ?? []);
  const isReaction = Array.isArray(input.react) && input.react.length > 0;
  return text || attached.length || isReaction ? { text, attached } : undefined;
};

export const AgentMessages = { TOOL: MessageTool.ID, of, textOf };
