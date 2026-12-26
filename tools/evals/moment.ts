import type { MessageAttachment } from "../../shared/types/conversation/turn/message.ts";
import type { VoiceName } from "../../shared/utils/project/index.ts";

export interface Texted {
  text?: string;
  attached?: MessageAttachment[];
  react?: string[];
}

export interface Room {
  messages: number;
  words: number;
}

export interface Job {
  does: string;
  answer: string;
}

export interface Moment {
  name: string;
  seat: "domain-lead" | "individual-contributor" | "project-lead";
  voice: VoiceName;
  said?: string[];
  known: string[];
  heard: string;
  by?: "agent";
  jobs?: Record<string, Job>;
  channel?: string;
  room?: Partial<Room>;
  files?: number;
  draws?: "html" | "svg";
  choices?: number;
  wants: string[];
  good: Texted[];
  dull: Texted[];
}
