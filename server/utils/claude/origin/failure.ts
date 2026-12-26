import { clip } from "../../../../shared/utils/text.ts";

const KEPT_CHARS = 200;
const NAMED = /^(?:\w*Error|Warning): /;
const OFFLINE = /\b(?:EAI_AGAIN|ECONN\w+|EHOSTUNREACH|ENETUNREACH|ENOTFOUND|ETIMEDOUT)\b|^curl: \((?:5|6|7|28|35|56)\)/;

export const updateFailure = (said: string[], ended: number | string): string => {
  if (said.some((line) => OFFLINE.test(line))) return "Anthropic didn't answer, so check that this Mac is online";
  const why = said.findLast((line) => NAMED.test(line)) ?? said.at(-1);
  return why ? clip(why.replace(NAMED, ""), KEPT_CHARS) : `the update ended with ${ended}`;
};
