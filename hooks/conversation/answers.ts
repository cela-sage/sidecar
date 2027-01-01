import { atom, read, update } from "claude-code";

import type { EngineInterface, ToolCallResult } from "claude-code";

import { beside } from "../beside";

// Held by the host rather than the module, since a reload during the turn resets module variables.
const answers = atom({ plugin: "sidecar", key: "answers" }, []);

const toldOf = (said: string[]): string => `The user answered while you work:

${said.join("\n\n")}

This is Sidecar telling you ahead. Their answer itself reaches you as their own message once this turn ends, and auto mode takes it as their yes only then. So run nothing now that rests on it, and don't answer it yet. Finish only the step you are in the middle of, then end this turn. The turn their message starts is where you act on it and go on with the rest of your work.`;

export async function holdAnswer($: EngineInterface, text: string): Promise<void> {
  await update($, answers, (list) => [...list, { text, isTold: false }]);
}

export async function takeAnswers($: EngineInterface): Promise<string[]> {
  let taken: string[] = [];
  await update($, answers, (list) => {
    taken = list.map(({ text }) => text);
    return [];
  });
  return taken;
}

/** Tells the agent of an answer that waits for its turn to end, beside the result of the call that just did, and once. */
export async function withAnswers($: EngineInterface, done: ToolCallResult): Promise<ToolCallResult> {
  if (!(await read($, answers)).some(({ isTold }) => !isTold)) return done;
  let untold: string[] = [];
  await update($, answers, (list) => {
    untold = list.flatMap(({ isTold, text }) => (isTold ? [] : [text]));
    return list.map((one) => ({ ...one, isTold: true }));
  });
  return untold.length ? beside(done, toldOf(untold)) : done;
}
