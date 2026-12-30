import type { MessageAttachment } from "../../shared/types/conversation/turn/message.ts";
import type { VoiceName } from "../../shared/utils/project/index.ts";

export interface Texted {
  text?: string;
  attached?: MessageAttachment[];
  react?: string[];
}

export type Drawing =
  "button" | "chart" | "html" | "mermaid" | "stat" | "status" | "steps" | "svg" | "table" | "timeline";

export interface Room {
  messages: number;
  words: number;
}

export interface Job {
  does: string;
  answer: string;
  isQuick?: true;
  isBuilders?: true;
}

export interface Moment {
  name: string;
  seat: "accountable-lead" | "domain-lead" | "individual-contributor" | "one-off-assistant" | "project-lead";
  voice: VoiceName;
  said?: string[];
  known: string[];
  heard: string;
  by?: "agent";
  isHandover?: true;
  jobs?: Record<string, Job>;
  channel?: string;
  isPost?: true;
  room?: Partial<Room>;
  files?: number;
  draws?: Drawing[];
  choices?: number;
  wants: string[];
  good: Texted[];
  dull: Texted[];
}
