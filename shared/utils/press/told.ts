import { filled } from "../filled.ts";

export interface PressTold {
  about: string;
  said: string;
  channel?: string;
}

const TOLD = /^On your card "([\s\S]+?)"(?: in #(\S+))?: ([\s\S]+)$/;

const textOf = ({ about, channel, said }: PressTold): string =>
  `On your card "${about}"${channel ? ` in #${channel}` : ""}: ${said}`;

const parse = (text: string): PressTold | undefined => {
  const [, about, channel, said] = TOLD.exec(text.trim()) ?? [];
  return about && said ? { about, said, ...filled({ channel }) } : undefined;
};

export const PressTold = { parse, textOf };
