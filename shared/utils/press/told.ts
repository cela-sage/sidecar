import { filled } from "../filled.ts";

export interface PressTold {
  about: string;
  said: string;
  channel?: string;
  more?: string;
}

const TOLD = /^On your card "([\s\S]+?)"(?: in #(\S+))?: ([\s\S]+?)(?:\n<card>\n([\s\S]*)\n<\/card>)?$/;

const textOf = ({ about, channel, more, said }: PressTold): string =>
  `On your card "${about}"${channel ? ` in #${channel}` : ""}: ${said}${more ? `\n<card>\n${more}\n</card>` : ""}`;

const parse = (text: string): PressTold | undefined => {
  const [, about, channel, said, more] = TOLD.exec(text.trim()) ?? [];
  return about && said ? { about, said, ...filled({ channel, more }) } : undefined;
};

export const PressTold = { parse, textOf };
