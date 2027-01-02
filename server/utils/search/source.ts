import { createHash } from "node:crypto";
import { union, upperFirst } from "es-toolkit";
import { SidecarConfig } from "../../../lib/config.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { clip } from "../../../shared/utils/text.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { ChannelStore } from "../channel/store.ts";
import { ChannelSync } from "../channel/sync.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { Projects } from "../project/index.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { Choices, type Choice } from "../person/choices.ts";
import { Moves } from "../conversation/list/move.ts";
import { Decisions, type Decision } from "../workstream/decisions.ts";
import { TaskFiles } from "../workstream/file.ts";
import type { SearchDoc } from "./store.ts";

export interface SlugDocs {
  decisions: SearchDoc[];
  posts: SearchDoc[];
  dms: SearchDoc[];
}

const YOU = "YOU";
const SAID_CHARS = 400;

const namesOf = (): ((key: string) => string) => {
  const faces = Faces.all();
  return (key) => (key === YOU ? "You" : (faces.get(key)?.name ?? key));
};

const searchedAs = (key: string, name: string): string => (key === YOU ? (SidecarConfig.read().user ?? "") : name);

const wordsOf = (text: string): string => Faces.named(Plain.of(text));

const saidOf = (text: string): string => clip(wordsOf(text), SAID_CHARS);

const leadOf = (who: Decision["who"]): string => Workstreams.SETTLER_NAME[Workstreams.settlerOf(who)];

const whyOf = (decision: Decision): string => {
  const { read } = decision;
  if (!read) return "";
  const text = saidOf(read.text);
  if (read.pick) return `${upperFirst(leadOf(read.who))} picked “${read.pick}”: ${text}`;
  return Decisions.isTheUsers(decision) ? `Why, from ${leadOf(read.who)}: ${text}` : `Why: ${text}`;
};

const decisions = (slug: string): SearchDoc[] => {
  const topic = slug.replaceAll("-", " ");
  const docs = Decisions.of(slug).map((one): SearchDoc => ({
    id: `decision:${slug}:${one.id}`,
    kind: "decision",
    slug,
    who: Decisions.isTheUsers(one) ? "You" : upperFirst(leadOf(one.who)),
    at: one.at,
    title: one.question ? saidOf(one.question) : topic,
    names: topic,
    body: [saidOf(one.text), whyOf(one)].filter(Boolean).join("\n"),
  }));
  return [...new Map(docs.map((one) => [one.id, one])).values()];
};

const said = (slug: string): Omit<SlugDocs, "decisions"> => {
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
    body: wordsOf(one.text),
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
    body: wordsOf(one.text),
  }));
  return { posts, dms };
};

const of = (slug: string): SlugDocs => ({ ...said(slug), decisions: decisions(slug) });

const slugs = (): string[] =>
  union(
    ChannelStore.slugs(),
    TaskFiles.all().map((one) => one.slug),
  );

const agents = (): SearchDoc[] =>
  liveSessions().map((session): SearchDoc => {
    const title = session.name ?? session.key;
    const { seat } = session;
    const name = Seated.nameOf(session);
    return {
      id: `agent:${session.key}`,
      kind: "agent",
      by: session.key,
      who: name,
      title,
      names: [name, seat.role, Projects.find(seat.project)?.token, seat.team].filter(Boolean).join(" "),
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

const placeNameOf = ({ domain, project, team }: Choice): string =>
  team ?? domain ?? Projects.find(project)?.name ?? "Every project";

const choices = (): SearchDoc[] => {
  const nameOf = namesOf();
  return Choices.all().map((one): SearchDoc => {
    const by = Moves.latest(one.by);
    return {
      id: `choice:${one.id}`,
      kind: "choice",
      by,
      who: nameOf(by),
      at: one.at,
      title: placeNameOf(one),
      names: Projects.find(one.project)?.token ?? "",
      body: wordsOf(one.text),
    };
  });
};

export const SearchSource = { agents, choices, of, slugs, workstreams };
