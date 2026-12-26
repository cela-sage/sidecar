import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { andList } from "../../../shared/utils/text.ts";

export const namesOf = (sessions: LiveSession[]): string =>
  andList(sessions.map((session) => `@${Seated.nameOf(session)} (${session.key})`));
