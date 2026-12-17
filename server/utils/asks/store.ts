import { and, eq, gte, inArray, lt, sql } from "drizzle-orm";
import * as Events from "../../db/events.ts";
import { db } from "../../db/index.ts";
import { asks } from "../../db/schema.ts";
import type { Ask, AskOutcome, AskSeed, AskSettled, AskType } from "../../../shared/types/asks.ts";
import type { Renamed } from "../../../shared/types/workstream/state.ts";
import { Notices } from "../../../shared/utils/notice.ts";

const EARLIER_MS = 7 * 86_400_000;

const changed = (): void => Events.publish({ topic: "notices.changed", data: {} });

const write = (ask: Ask): void => {
  const closed = ask.state === "open" ? undefined : (ask.outcome?.at ?? new Date().toISOString());
  const row = {
    id: ask.id,
    kind: ask.kind,
    slug: ask.slug || null, // external contract
    state: ask.state,
    at: ask.at,
    closed: closed ?? null, // external contract
    body: ask,
  };
  db().insert(asks).values(row).onConflictDoUpdate({ target: asks.id, set: row }).run();
};

const bodies = (rows: { body: Ask }[]): Ask[] => rows.map(({ body }) => body);

const get = (id: string): Ask | undefined => {
  const [row] = db().select({ body: asks.body }).from(asks).where(eq(asks.id, id)).all();
  return row?.body;
};

const open = (): Ask[] => bodies(db().select({ body: asks.body }).from(asks).where(eq(asks.state, "open")).all());

const earlier = (now = Date.now()): Ask[] =>
  bodies(
    db()
      .select({ body: asks.body })
      .from(asks)
      .where(and(eq(asks.state, "answered"), gte(asks.closed, new Date(now - EARLIER_MS).toISOString())))
      .all(),
  );

const settledPosts = (): Set<string> =>
  new Set(
    db()
      .select({ source: sql<string>`json_extract(${asks.body}, '$.source')` })
      .from(asks)
      .where(and(eq(asks.kind, "mention"), sql`json_extract(${asks.body}, '$.outcome.how') IN ('read', 'done')`))
      .all()
      .map(({ source }) => source),
  );

const put = (ask: Ask): void => {
  write(ask);
  changed();
};

const file = (seed: AskSeed): Ask => {
  const ask: Ask = { ...seed, state: "open" };
  put(ask);
  return ask;
};

export interface AskCloseOptions {
  id: string;
  state?: "answered" | "void";
  outcome: AskOutcome;
}

const close = ({ id, state = "answered", outcome }: AskCloseOptions): Ask | undefined => {
  const ask = get(id);
  if (ask?.state !== "open") return undefined;
  const closed: Ask = { ...ask, state, outcome };
  put(closed);
  return closed;
};

export interface AskSync {
  kinds: readonly AskType[];
  slug?: string;
  open: AskSeed[];
  settled?: AskSettled[];
}

const sameAs = (was: Ask, seed: AskSeed): boolean =>
  was.what === seed.what &&
  was.from === seed.from &&
  JSON.stringify([was.detail, was.options]) === JSON.stringify([seed.detail, seed.options]);

// A row closed here stays closed: its id comes from its source, so a source still listing it never opens it twice.
const sync = ({ kinds, slug, open: seeds, settled = [] }: AskSync): boolean => {
  const live = bodies(
    db()
      .select({ body: asks.body })
      .from(asks)
      .where(and(eq(asks.state, "open"), inArray(asks.kind, [...kinds]), slug ? eq(asks.slug, slug) : undefined))
      .all(),
  );
  const named = [...seeds, ...settled.map(({ seed }) => seed)].map((one) => one.id);
  const known = new Map(
    bodies(db().select({ body: asks.body }).from(asks).where(inArray(asks.id, named)).all()).map((one) => [
      one.id,
      one,
    ]),
  );
  const listed = new Set(seeds.map((one) => one.id));
  const endings = new Map(settled.map((one) => [one.seed.id, one.outcome]));
  const writes: Ask[] = [
    ...seeds.flatMap((seed): Ask[] => {
      const was = known.get(seed.id);
      return was && (was.state !== "open" || sameAs(was, seed)) ? [] : [{ ...seed, state: "open" }];
    }),
    ...live.flatMap((was): Ask[] => {
      if (listed.has(was.id)) return [];
      const outcome = endings.get(was.id);
      return [outcome ? { ...was, state: "answered", outcome } : { ...was, state: "dropped" }];
    }),
    ...settled.flatMap(({ seed, outcome }): Ask[] =>
      known.has(seed.id) ? [] : [{ ...seed, state: "answered", outcome }],
    ),
  ];
  for (const one of writes) write(one);
  return writes.length > 0;
};

const prune = (now = Date.now()): void => {
  db()
    .delete(asks)
    .where(and(eq(asks.state, "dropped"), lt(asks.closed, new Date(now - EARLIER_MS).toISOString())))
    .run();
};

const carriedAsk = (ask: Ask, renamed: Renamed): Ask => ({
  ...ask,
  id: Notices.carriedId(ask.id, renamed) ?? ask.id,
  slug: renamed.to,
});

// Each row's id names the workstream, so a rename rewrites it and the next sync finds its rows and refreshes their detail.
const carry = (renamed: Renamed): void => {
  const named = bodies(db().select({ body: asks.body }).from(asks).where(eq(asks.slug, renamed.from)).all());
  for (const ask of named) {
    db().delete(asks).where(eq(asks.id, ask.id)).run();
    write(carriedAsk(ask, renamed));
  }
};

export const Asks = { carry, changed, close, earlier, file, get, open, prune, put, settledPosts, sync };
