import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { andList } from "../../../shared/utils/text.ts";

/** Each agent with its key, which a chat draws as a tag with its face. */
export const namesOf = (sessions: LiveSession[]): string =>
  andList(sessions.map((session) => `@${Seated.nameOf(session)} (${session.key})`));
