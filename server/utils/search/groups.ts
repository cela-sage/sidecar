import { orderBy, sortBy, sumBy, union, uniqBy } from "es-toolkit";
import type {
  AgentResult,
  DecisionResult,
  DmResult,
  SearchAnswer,
  ThreadResult,
} from "../../../shared/types/search.ts";
import { SearchDocs, type Doc, type DocOf } from "./docs.ts";
import type { Near } from "./vectors.ts";
import { SearchWords, type Marked } from "./words.ts";

interface Found {
  marked: Marked[];
  near: Near[];
  floor: number;
}

interface Fused {
  row: number;
  score: number;
  marks?: Marked;
}

interface Hit<D extends Doc = Doc> extends Omit<Fused, "row"> {
  doc: D;
}

type Said = DocOf<"post" | "dm">;
type Groups = Pick<SearchAnswer, "agents" | "channels" | "decisions" | "threads">;

interface Known {
  best: Hit<Said>;
  score: number;
  posts: number;
}

const PER_KIND = 30;
const RRF_K = 60;
const WEAK_WEIGHT = 0.35;

const gain = (rank: number, weight = 1): number => weight / (RRF_K + rank + 1);

const fuse = ({ marked, near, floor }: Found): Fused[] => {
  const byWord = marked.map((marks, rank): Fused => ({
    row: marks.row,
    marks,
    score: gain(rank, marks.isWeak ? WEAK_WEIGHT : 1),
  }));
  const byMeaning = near
    .filter(({ distance }) => distance <= floor)
    .map(({ row }, rank): Fused => ({ row, score: gain(rank) }));
  const fused = [...Map.groupBy([...byWord, ...byMeaning], ({ row }) => row)].map(([row, found]) => ({
    row,
    marks: found[0]?.marks,
    score: sumBy(found, ({ score }) => score),
  }));
  return orderBy(fused, ["score"], ["desc"]);
};

const isAgent = (hit: Hit): hit is Hit<DocOf<"agent">> => hit.doc.kind === "agent";

const isSaid = (hit: Hit): hit is Hit<Said> => hit.doc.kind === "post" || hit.doc.kind === "dm";

// A hit only on the author's name says who they are, not what they know, so it does not count towards Who knows.
const isAbout = ({ doc, marks }: Hit<Said>): boolean => doc.by !== "YOU" && (!marks || SearchWords.isHit(marks.body));

const lineOf = ({ doc, marks }: Hit<Said>): DmResult["line"] => SearchWords.segments(marks?.body || doc.head);

const knownOf = (hits: Hit[]): Map<string, Known> => {
  const BEST_HITS = 2;
  const byAuthor = Map.groupBy(hits.filter(isSaid).filter(isAbout), ({ doc }) => doc.by);
  const live = SearchDocs.agentsAmong([...byAuthor.keys()]);
  return new Map(
    [...byAuthor].flatMap(([key, said]): [string, Known][] => {
      const [best] = said;
      const score = sumBy(said.slice(0, BEST_HITS), (one) => one.score);
      return best && live.has(key) ? [[key, { best, score, posts: said.length }]] : [];
    }),
  );
};

const agentsOf = (hits: Hit[]): Groups["agents"] => {
  const named = new Map(hits.filter(isAgent).map((hit) => [hit.doc.by, hit]));
  const known = knownOf(hits);
  const found = union([...named.keys()], [...known.keys()]).map((key) => {
    const name = named.get(key);
    const know = known.get(key);
    return { key, name, know, isNamed: !!name?.marks, score: (name?.score ?? 0) + (know?.score ?? 0) };
  });
  const rows = orderBy(found, ["isNamed", "score"], ["desc", "desc"])
    .slice(0, PER_KIND)
    .flatMap(({ key, name, know }): AgentResult[] => {
      if (know) {
        const { best, posts } = know;
        const slug = best.doc.kind === "dm" ? (best.doc.slugs[0] ?? "") : best.doc.slug;
        const { who } = name?.doc ?? best.doc;
        return [{ kind: "agent", key, name: who, line: lineOf(best), knows: { posts, slug } }];
      }
      if (!name) return [];
      const { doc, marks } = name;
      return [{ kind: "agent", key, name: doc.who, line: SearchWords.segments(marks?.title || doc.title) }];
    });
  return { total: found.length, rows };
};

const channelsOf = (hits: Hit[]): Groups["channels"] => {
  const found = hits.flatMap(({ doc, marks }) =>
    doc.kind === "channel"
      ? [{ kind: doc.kind, slug: doc.slug, title: doc.title.slice(doc.slug.length + 1), byMeaning: !marks }]
      : [],
  );
  const rows = sortBy(found, ["byMeaning"]);
  return { total: rows.length, rows: rows.slice(0, PER_KIND) };
};

const decisionOf = ({ doc, marks }: Pick<Hit, "doc" | "marks">): DecisionResult[] => {
  if (doc.kind !== "choice" && doc.kind !== "decision") return [];
  const { at, head, id, title, who } = doc;
  const place: DecisionResult["place"] =
    doc.kind === "choice" ? { kind: "conversation", key: doc.by } : { kind: "channel", slug: doc.slug };
  const question = SearchWords.segments(marks?.title || title);
  const line = SearchWords.segments(marks?.body || head);
  return [{ kind: "decision", id, place, who, at, question, line, byMeaning: !marks }];
};

const decisionsOf = (hits: Hit[]): Groups["decisions"] => {
  const rows = hits.flatMap(decisionOf);
  return { total: rows.length, rows: rows.slice(0, PER_KIND) };
};

const postOf = ({ id }: Said): string => id.slice(id.lastIndexOf(":") + 1);

const rootOf = (doc: DocOf<"post">): string => doc.root ?? postOf(doc);

const threadOf = (doc: Said): string => (doc.kind === "dm" ? doc.id : `${doc.slug}:${rootOf(doc)}`);

const threadsOf = (hits: Hit[]): Groups["threads"] => {
  const threads = uniqBy(hits.filter(isSaid), ({ doc }) => threadOf(doc));
  const shown = threads.slice(0, PER_KIND);
  const replies = SearchDocs.repliesTo(shown.flatMap(({ doc }) => (doc.kind === "post" ? [rootOf(doc)] : [])));
  const rows = shown.map((hit): ThreadResult | DmResult => {
    const { doc, marks } = hit;
    const { id, by, who, at } = doc;
    const said = { id, by, who, at, line: lineOf(hit), byMeaning: !marks };
    if (doc.kind === "dm") return { ...said, kind: "dm", slugs: doc.slugs, to: doc.to, whom: doc.whom };
    const root = rootOf(doc);
    const thread = { slug: doc.slug, post: postOf(doc), root, inReply: !!doc.root, replies: replies.get(root) ?? 0 };
    return { ...said, kind: "thread", ...thread };
  });
  return { total: threads.length, rows };
};

export interface ClosestAsk {
  near: Near[];
  found: Groups["decisions"];
}

// The model puts a decision asked in other words among the nearest more often than within the floor.
export const closestOf = ({ near, found }: ClosestAsk): DecisionResult[] => {
  const shown = new Set(found.rows.map(({ id }) => id));
  const docs = SearchDocs.read(near.map(({ row }) => row));
  return near
    .flatMap(({ row }) => docs.get(row) ?? [])
    .flatMap((doc) => decisionOf({ doc }))
    .filter(({ id }) => !shown.has(id));
};

export const groupsOf = (found: Found): Groups => {
  const fused = fuse(found);
  const docs = SearchDocs.read(fused.map((one) => one.row));
  const hits = fused.flatMap(({ row, ...one }): Hit[] => {
    const doc = docs.get(row);
    return doc ? [{ ...one, doc }] : [];
  });
  return { agents: agentsOf(hits), channels: channelsOf(hits), decisions: decisionsOf(hits), threads: threadsOf(hits) };
};
