import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { Guested } from "../../../shared/types/channel.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Faces } from "../sessions/faces.ts";
import { Moves } from "../sessions/moves.ts";
import { Members } from "./members.ts";
import { Reach, type Author } from "./reach.ts";
import { ChannelStore } from "./store.ts";
import { ChannelSync, type Synced } from "./sync.ts";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";

export interface GuestInput {
  given: string;
  key: string;
  author: Author;
}

export interface NamedInput {
  given: string;
  named: string;
}

// The user, the Assistant and the channel's own Domain Lead bring a guest in, so a lead needs no one to add a specialist.
const hosts = ({ file, folded }: Synced, { by, who }: Author): void => {
  const isHost = who === "YOU" || who === "EA" || (who === "DL" && folded.joined.has(by));
  if (!isHost)
    throw new Refusal(
      `only ${SidecarConfig.user()}, the Assistant or the Domain Lead of #${file.slug} invites a guest`,
      2,
    );
};

// A guest joins by a line rather than its title, so it keeps its own row and workstream and leaves only by /uninvite.
const invite = async ({ given, key: asked, author }: GuestInput): Promise<Guested> => {
  const synced = ChannelSync.sync(given);
  const { file, folded, sessions } = synced;
  hosts(synced, author);
  const key = Moves.latest(asked);
  const session = sessions.find((one) => one.key === key);
  if (!session) throw new Refusal(`no conversation has the key ${asked}`, 2);
  const title = session.name ? Titles.parse(session.name) : undefined;
  const face = Faces.draw({ key, project: title?.token ?? "" });
  if (folded.archived) throw new Refusal(`#${file.slug} is archived, so it takes no guest`, 2);
  if (folded.joined.has(key)) throw new Refusal(`${face.name} is already in #${file.slug}`, 2);
  if (!title?.role) throw new Refusal(`${face.name} has no role in its title, so it cannot join a channel`, 2);
  ChannelStore.append(file.slug, {
    kind: "invite",
    key,
    title: session.name ?? key,
    role: title.role,
    by: author.by,
    ...(session.presence === "offline" ? { offline: true as const } : {}),
  });
  ChannelSync.changed(file.slug);
  return { key, name: face.name };
};

const uninvite = async ({ given, key: asked, author }: GuestInput): Promise<Guested> => {
  const synced = ChannelSync.sync(given);
  const { file, folded } = synced;
  hosts(synced, author);
  const key = Moves.latest(asked);
  const name = Faces.nameOf(key);
  if (!folded.guests.has(key)) {
    const why = folded.joined.has(key) ? "is a member by its title, not a guest" : "is not in the channel";
    throw new Refusal(`${name} ${why}, so /uninvite has nothing to take out of #${file.slug}`, 2);
  }
  ChannelStore.append(file.slug, { kind: "uninvite", key, by: author.by });
  ChannelSync.changed(file.slug);
  return { key, name };
};

const keyOf = ({ given, named }: NamedInput): string => {
  const { folded, sessions } = ChannelSync.sync(given);
  const faces = Faces.all();
  const nameOf = (key: string): string | undefined => faces.get(key)?.name;
  const members = Members.of(folded, sessions).map(({ key }) => ({ key, name: nameOf(key) }));
  const everyone = sessions.map(({ key, agent }) => ({ key, name: agent?.name ?? nameOf(key) }));
  const found = Reach.resolve(named.replace(/^@/, ""), { members, left: [], everyone, removed: [] });
  const [one, ...more] = found;
  if (!one) throw new Refusal(`no agent is named ${named}`, 2);
  if (more.length) throw new Refusal(`${named} names ${found.map((hit) => hit.key).join(" and ")}, so give its key`, 2);
  return one.key;
};

export const Guests = { invite, keyOf, uninvite };
