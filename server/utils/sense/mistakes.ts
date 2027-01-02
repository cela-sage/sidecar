import type { CodeMistake, CodeSenseAsk } from "../../../shared/types/code.ts";
import { SenseFiles } from "./file.ts";
import { Readers } from "./reader.ts";

const of = async (ask: CodeSenseAsk): Promise<CodeMistake[] | undefined> => {
  const file = await SenseFiles.of(ask);
  const readers = Readers.of(file);
  if (!readers.length) return undefined;
  return (await Promise.all(readers.map((one) => one.mistakes(file)))).flat();
};

export const SenseMistakes = { of };
