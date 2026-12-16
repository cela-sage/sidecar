import type { AskSeed, AskSettled, AskType } from "../../../../shared/types/asks.ts";
import type { TaskFile } from "../../../../shared/types/workstream/state.ts";

export interface AskRead {
  open: AskSeed[];
  settled?: AskSettled[];
}

export interface AskSource {
  kinds: readonly AskType[];
  bySlug?: boolean;
  read: (files: () => TaskFile[]) => AskRead;
}
