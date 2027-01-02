import { omit } from "es-toolkit";
import { SidecarConfig } from "../../../lib/config.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import { PersonalityForm, type PersonalityOwn } from "../../../shared/utils/personality.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { bySidecar } from "../conversation/reach/marker.ts";
import { Forms } from "../personality/forms.ts";
import { Tells } from "../review/keep/tell.ts";
import { People } from "./people.ts";

export interface Landing {
  key: string;
  lines: PersonalityOwn;
  isOwn?: boolean;
}

// A sleeping agent reads its form as it wakes, so only one that is online has to hear of it.
const tell = ({ id, key, presence }: LiveSession): void => {
  const form = Forms.of(key);
  if (presence !== "online" || !form) return;
  const asked = `${SidecarConfig.userAtStart()} wants you to text another way from now on.`;
  Tells.tell(id, bySidecar(`${asked} This is your personality now:\n\n${PersonalityForm.textOf(form)}`));
};

const follow = (session: LiveSession, changed: PersonalityOwn): void => {
  const held = People.of(session.key)?.lines;
  const names = PersonalityForm.Own.keyof().options.filter((name) => changed[name]);
  if (held && names.some((name) => held[name])) People.shape({ key: session.key, lines: omit(held, names) });
  tell(session);
};

/** Changes lines of an agent's form, and where it leads a domain everyone in it takes them over. */
const land = ({ key, lines, isOwn = false }: Landing): void => {
  People.mint(key);
  People.shape({ key, lines: { ...People.of(key)?.lines, ...lines } });
  const session = liveSessions().find((one) => one.key === key);
  if (session && !isOwn) tell(session);
  for (const one of Forms.followersOf(key)) follow(one, lines);
};

export const Reshaping = { land };
