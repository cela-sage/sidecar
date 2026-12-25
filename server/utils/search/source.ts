import { createHash } from "node:crypto";
import { SidecarConfig } from "../../../lib/config.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { ChannelStore } from "../channel/store.ts";
import { ChannelSync } from "../channel/sync.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { Projects } from "../project/index.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { TaskFiles } from "../workstream/file.ts";
import type { SearchDoc } from "./store.ts";

export interface ChannelDocs {
  posts: SearchDoc[];
  dms: SearchDoc[];
}

const YOU = "YOU";

const namesOf = (): ((key: string) => string) => {
  const faces = Faces.all();
  return (key) => (key === YOU ? "You" : (faces.get(key)?.name ?? key));
};

const searchedAs = (key: string, name: string): string => (key === YOU ? (SidecarConfig.read().user ?? "") : name);

const channel = (slug: string): ChannelDocs => {
  const folded = ChannelSync.refold(slug);
  const nameOf = namesOf();
  const posts = [...folded.posts.values()].map((one): SearchDoc => ({
    id: `post:${slug}:${one.id}`,
    kind: "post",
    slug,
    ...filled({ root: one.thread }),
    by: one.by,
    who: nameOf(one.by),
    at: one.at,
    title: "",
    names: searchedAs(one.by, nameOf(one.by)),
    body: Plain.of(one.text),
  }));
  const dms = [...folded.dms.values()].map((one): SearchDoc => ({
    id: `dm:${one.at}|${createHash("sha1").update(one.text).digest("hex").slice(0, 8)}`,
    kind: "dm",
    by: one.from,
    who: nameOf(one.from),
    to: one.to,
    whom: nameOf(one.to),
    at: one.at,
    title: "",
    names: `${searchedAs(one.from, nameOf(one.from))} ${searchedAs(one.to, nameOf(one.to))}`,
    body: Plain.of(one.text),
  }));
  return { posts, dms };
};

const agents = (): SearchDoc[] =>
  liveSessions({ scope: "all" }).map((session): SearchDoc => {
    const title = session.name ?? session.key;
    const { seat } = session;
    const name = Seated.nameOf(session);
    return {
      id: `agent:${session.key}`,
      kind: "agent",
      by: session.key,
      who: name,
      title,
      names: [name, seat?.role, Projects.find(seat?.project)?.token, seat?.team].filter(Boolean).join(" "),
      body: "",
    };
  });

const workstreams = (): SearchDoc[] =>
  TaskFiles.all().map((file): SearchDoc => ({
    id: `channel:${file.slug}`,
    kind: "channel",
    slug: file.slug,
    title: `${[file.slug, file.task.id, ...(file.task.was ?? [])].filter(Boolean).join(" ")} ${file.title}`,
    names: file.task.project ?? "",
    body: file.description ?? "",
  }));

export const SearchSource = { agents, channel, channels: ChannelStore.slugs, workstreams };
