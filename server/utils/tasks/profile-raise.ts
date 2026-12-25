import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { Handles } from "../../../shared/utils/handles.ts";
import { Channels } from "../channel/index.ts";
import { Profile, type Dropping, type ProfileRead, type Proposal } from "../person/profile.ts";
import { TaskCaller } from "../workstream/caller.ts";
import { HeldChanges } from "./held-changes.ts";

export interface ProfileProposal extends Proposal {
  session: string;
  in?: string;
}

// A model types this command, so only a call with no session, the user's own terminal, writes the profile with no yes.
const propose = async ({ session, in: given, ...proposal }: ProfileProposal): Promise<string> => {
  Profile.check(proposal);
  if (!session) return Profile.add(proposal);
  const slug = TaskCaller.channelOf(TaskCaller.of(session), given);
  const text = `@${Handles.USER} Yes or no: add this line to your profile, which loads into every agent? Your ✅ lands it, and your ❌ drops it.\n\n> ${proposal.text}\n\nFrom ${proposal.source}.`;
  const post = await Channels.post({ given: slug, author: TaskCaller.author(session), text });
  HeldChanges.hold({ channel: slug, post: post.id }, { kind: "profile", ...proposal });
  return `raised in #${slug} as ${post.id}, and it lands on ${SidecarConfig.user()}'s ✅`;
};

export interface ProfileDrop extends Dropping {
  session: string;
}

const drop = ({ session, ...dropping }: ProfileDrop): ProfileRead => {
  if (session) throw new Refusal(`only ${SidecarConfig.user()} drops a profile line, from their own terminal`, 2);
  return Profile.drop(dropping);
};

export const ProfileRaise = { drop, propose };
