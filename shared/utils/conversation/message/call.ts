import { CardId, MessageAsk, MessageAttachment, type AgentMessage } from "../../../types/conversation/turn/message.ts";
import { PullRequests } from "../../pull/index.ts";
import { Answers } from "../../answer.ts";
import { oneLine } from "../../text.ts";
import { MessageTool } from "./tool.ts";

interface Said {
  text?: unknown;
  ask?: unknown;
}

export interface MessageCall {
  tool: string;
  input: unknown;
  ref?: string;
}

const ID_CHARS = 6;

const isInput = (input: unknown): input is Said & { attach?: unknown; react?: unknown } =>
  typeof input === "object" && !!input && !Array.isArray(input);

/** What a call asked is named after the call, so the transcript and the server give it one id. */
const askIdOf = (ref = ""): string | undefined =>
  CardId.safeParse(
    ref
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(-ID_CHARS),
  ).data;

const textOf = ({ text, ask }: Said, ref?: string): string => {
  const words = typeof text === "string" ? text.trim() : "";
  const asked = MessageAsk.safeParse(ask).data;
  if (!asked) return words;
  const choices = asked.choices.map(Answers.itemOf).join("\n");
  const id = asked.id ?? askIdOf(ref);
  const marks = [
    ...(id ? [`id="${id}"`] : []),
    ...(asked.link?.length ? [`link="${asked.link.join(" ")}"`] : []),
    ...(asked.ideas ? ["ideas"] : []),
    ...(asked.about ? [`about="${asked.about}"`] : []),
  ].join(" ");
  const opened = marks ? `::question{${marks}}` : "::question";
  const question = asked.question ? `${oneLine(asked.question)}\n\n` : "";
  return [words, `${opened}\n${question}${choices}\n::`].filter(Boolean).join("\n\n");
};

// An attachment the chat can't read drops alone, so the words it came with still arrive.
const of = ({ tool, input, ref }: MessageCall): AgentMessage | undefined => {
  if (tool !== MessageTool.ID || !isInput(input)) return undefined;
  const said = textOf(input, ref);
  const given: unknown[] = Array.isArray(input.attach) ? input.attach : [];
  const { attached, text } = PullRequests.attach({
    text: said,
    attached: given.flatMap((one) => MessageAttachment.safeParse(one).data ?? []),
  });
  const isReaction = Array.isArray(input.react) && input.react.length > 0;
  return text || attached.length || isReaction ? { text, attached } : undefined;
};

export const AgentMessages = { TOOL: MessageTool.ID, askIdOf, of, textOf };
