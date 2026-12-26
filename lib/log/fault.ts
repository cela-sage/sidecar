import { constants } from "node:os";
import type { ErrorFact, LogPlace } from "../../shared/types/log.ts";
import { filled } from "../../shared/utils/filled.ts";
import { Json } from "../json.ts";
import { LogPlaces, type PlacedFrame } from "./place.ts";

type Said = Pick<ErrorFact, "code" | "key" | "name" | "says">;

const NAME = /^[A-Z]\w{0,60}$/;
const CODE = /^(E[A-Z]{3,}|(EAI|ERR|SQLITE|UND_ERR)_[A-Z_]+)$/;
const KEY = /\b[0-9a-f]{8}\b/;
// The names of errors Sidecar, its libraries and Node throw, where any other could be a word of the user's.
const NAMED = /\b(?:Abort|Aggregate|Fetch|Range|Reference|Sqlite|Syntax|Timeout|Type|Zod)Error\b|\bRefusal\b/;
const CODED = /\bE[A-Z]{3,}\b/g;
const ERRNO = new Set([...Object.keys(constants.errno), "ENOTFOUND"]);

const codeOf = (error: Error): string | undefined => {
  const code = Json.text(Json.record(error)?.code);
  return code && CODE.test(code) ? code : undefined;
};

/** What macOS calls an error of its own: the part of the system it came from, and its number there. */
const appleOf = (error: Error): Pick<Said, "code" | "name"> => {
  const { code, domain } = Json.record(error) ?? {};
  return typeof code === "number" && typeof domain === "string" && NAME.test(domain)
    ? { code: String(code), name: domain }
    : {};
};

/** The error under every one that wraps it, which is the one that says where it began. */
const rootOf = (error: Error): Error => (error.cause instanceof Error ? rootOf(error.cause) : error);

// Words with something filled in give only what names no one: a conversation's key and the system's own names for what failed.
const inWords = (text: string): Said => {
  const key = KEY.exec(text)?.[0];
  const name = NAMED.exec(text)?.[0];
  const code = text.match(CODED)?.find((one) => ERRNO.has(one));
  return filled({ key, name, code });
};

const saysIn = (sentence: string, frames: PlacedFrame[]): Pick<Said, "says"> =>
  LogPlaces.isWritten(sentence, frames) ? { says: sentence } : {};

/** An error as the log keeps it: what kind it is and where, and never what it says about the user's things. */
const of = (given: Error): LogPlace & Said => {
  const error = rootOf(given);
  const frames = LogPlaces.framesOf(error);
  const code = codeOf(error);
  const name = [error.name, error.constructor.name].find((one) => one !== "Error" && NAME.test(one));
  return {
    ...filled({ name, code }),
    ...appleOf(error),
    ...saysIn(error.message, frames),
    ...LogPlaces.of(frames),
  };
};

export interface HeardLine {
  args: unknown[];
  /** Made where the line was written, so its stack says who wrote it. */
  here: Error;
}

/** A line Sidecar wrote to its console. */
const ofLine = ({ args, here }: HeardLine): Omit<ErrorFact, "kind"> => {
  const frames = LogPlaces.framesOf(here);
  const words = args.filter((one) => typeof one === "string").join(" ");
  const error = args.find((one) => one instanceof Error);
  const { place, trail } = LogPlaces.of(frames);
  const said = { ...inWords(words), ...saysIn(words, frames) };
  if (!error) return { ...said, ...filled({ place, trail }) };
  return { ...said, ...of(error), ...filled({ caught: place }) };
};

export const LogFault = { inWords, of, ofLine };
