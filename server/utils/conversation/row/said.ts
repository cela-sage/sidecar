import { Json } from "../../../../lib/json.ts";
import type { AgentMessage, MessageAttachment } from "../../../../shared/types/conversation/turn/message.ts";
import type { ToolAim, ToolCall } from "../../../../shared/types/conversation/tool.ts";
import type { Question, QuestionOption } from "../../../../shared/types/question.ts";
import { AgentMessages } from "../../../../shared/utils/conversation/message/call.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import type { TurnKind } from "../turn/chat.ts";
import { ToolCalls } from "./calls.ts";

export interface RowWords {
  text: string;
  kind: TurnKind;
  tool?: string;
  act?: string;
  arg?: string;
  aims?: ToolAim[];
  call?: ToolCall;
  ref?: string;
  bg?: true;
  ask?: Question[];
  attached?: MessageAttachment[];
}

const optionsOf = (raw: unknown): QuestionOption[] => {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((one) => {
    const rec = Json.record(one);
    if (typeof rec?.label !== "string" || !rec.label) return [];
    return [{ label: rec.label, description: typeof rec.description === "string" ? rec.description : undefined }];
  });
};

const asksOf = (input: unknown): Question[] | undefined => {
  const questions = Json.record(input)?.questions;
  if (!Array.isArray(questions)) return undefined;
  const out = questions.flatMap((one) => {
    const rec = Json.record(one);
    if (typeof rec?.question !== "string" || !rec.question) return [];
    return [
      {
        question: rec.question,
        header: typeof rec.header === "string" ? rec.header : undefined,
        multi: rec.multiSelect === true ? (true as const) : undefined,
        options: optionsOf(rec.options),
      },
    ];
  });
  return out.length ? out : undefined;
};

// An assistant turn carries one block type at a time, so the first kind present decides the turn.
export const saidOf = (content: unknown): RowWords | undefined => {
  if (typeof content === "string") return content.trim() ? { text: content, kind: "narration" } : undefined;
  if (!Array.isArray(content)) return undefined;
  const spoken: string[] = [];
  const thought: string[] = [];
  let tool: string | undefined;
  let act: string | undefined;
  let arg: string | undefined;
  let aims: ToolAim[] | undefined;
  let call: ToolCall | undefined;
  let ref: string | undefined;
  let bg: true | undefined;
  let ask: Question[] | undefined;
  let message: AgentMessage | undefined;
  for (const part of content) {
    const rec = Json.record(part);
    if (!rec) continue;
    if (rec.type === "text" && typeof rec.text === "string") spoken.push(rec.text);
    else if (rec.type === "thinking" && typeof rec.thinking === "string") thought.push(rec.thinking);
    else if (rec.type === "tool_use" && typeof rec.name === "string" && !tool) {
      tool = rec.name;
      ref = typeof rec.id === "string" ? rec.id : undefined;
      message = AgentMessages.of({ tool, input: rec.input, ...filled({ ref }) });
      act = ToolCalls.actOf(rec.name, rec.input);
      arg = ToolCalls.argOf(rec.name, rec.input);
      aims = ToolCalls.aimsOf(rec.name, rec.input);
      call = ToolCalls.callOf(rec.name, rec.input);
      ask = rec.name === "AskUserQuestion" ? asksOf(rec.input) : undefined;
      bg = Json.record(rec.input)?.run_in_background === true ? true : undefined;
    }
  }
  const say = spoken.join("");
  if (say.trim()) return { text: say, kind: "narration" };
  const think = thought.join("");
  if (think.trim()) return { text: think, kind: "thinking" };
  if (message) return { ...message, kind: "message", ref };
  return tool && tool !== AgentMessages.TOOL
    ? { text: tool, kind: "acting", tool, act, arg, aims, call, ref, bg, ask }
    : undefined;
};
