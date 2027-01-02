import type { CodeName, CodeSenseAt } from "../../../shared/types/code.ts";
import { SenseFiles } from "./file.ts";
import { Readers } from "./reader.ts";

/** What the name at a place is, from the first reader that knows it. */
const at = async (ask: CodeSenseAt): Promise<CodeName | undefined> => {
  const file = await SenseFiles.of(ask);
  const spot = SenseFiles.spotOf(file, ask);
  if (!spot) return undefined;
  for (const reader of Readers.at(file, spot)) {
    const known = await reader.name(file, spot);
    if (known) return known;
  }
  return undefined;
};

export const SenseNames = { at };
