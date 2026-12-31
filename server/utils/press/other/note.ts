import { Moves } from "../../conversation/list/move.ts";
import { Copies, type CopyNote } from "../../rule/copy.ts";
import { PressStore } from "../store.ts";
import { OthersTold } from "./told.ts";

const KIND = "brought" as const;

/** What Sprout brought since the asker last heard, which goes in ahead of the user's next words, since those may be about it. */
const noteOf = (key: string): CopyNote | undefined => {
  const [heard = ""] = [key, ...Moves.before(key)].flatMap((one) => Copies.held(KIND, one) ?? []);
  const came = Object.values(PressStore.all(key)).flatMap(({ other }) =>
    other?.state === "done" && other.cameAt > heard ? [other] : [],
  );
  const hash = came
    .map(({ cameAt }) => cameAt)
    .sort()
    .at(-1);
  return hash ? { kind: KIND, hash, text: came.map(OthersTold.broughtOf).join("\n\n") } : undefined;
};

export const OthersNotes = { noteOf };
