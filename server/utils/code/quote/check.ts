import { basename } from "node:path";
import { readTextSafe } from "../../../../lib/file.ts";
import { plural } from "../../../../shared/utils/text.ts";
import { QuoteLines } from "./lines.ts";

export interface CodeQuote {
  code: string;
  path: string;
}

const MOST = 60;

/** Why an agent can't show these lines, in words that say how it can. */
const wrongIn = ({ code, path }: CodeQuote): string | undefined => {
  const name = basename(path);
  const count = code.trim().split("\n").length;
  if (count > MOST)
    return `That is ${count} lines of ${name}. Show the ones it is about, ${MOST} at most, or attach the file.`;
  const starts = QuoteLines.startsOf(readTextSafe(path) ?? "", code);
  if (!starts.length)
    return `Those lines are not in ${name} now. Read it again and copy them whole, one under the other, with nothing left out.`;
  return starts.length > 1
    ? `Those lines are in ${name} ${plural(starts.length, "time")}. Add a line before or after, so it is clear which ones you mean.`
    : undefined;
};

export const QuoteCheck = { wrongIn };
