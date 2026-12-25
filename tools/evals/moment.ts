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

/** One made-up moment of a chat, with what a good text does in it and two replies that show the judge works. */
export interface Moment {
  name: string;
  seat: "domain-lead" | "executive-assistant" | "individual-contributor";
  voice: VoiceName;
  said?: string[];
  known: string[];
  heard: string;
  by?: "agent";
  jobs?: Record<string, Job>;
  /** What a read of any channel answers, where a post matters to the chat. */
  channel?: string;
  room?: Partial<Room>;
  files?: number;
  /** The fence the user has to get, for a chat where they ask to see something. */
  draws?: "html" | "svg";
  /** The fewest answers the user gets to press, where the text leaves them a choice. */
  choices?: number;
  wants: string[];
  good: Texted[];
  dull: Texted[];
}
