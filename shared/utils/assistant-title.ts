import { Titles } from "./titles.ts";

const SEAT = "EA assistant";

const of = (token: string): string => `[${token}] ${SEAT}`;

const is = (name = ""): boolean => Titles.parse(name)?.words.join(" ") === SEAT;

export const AssistantTitle = { is, of };
