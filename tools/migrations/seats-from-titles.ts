import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { parseArgs } from "node:util";
import z from "zod";

type Role = "EA" | "DL" | "SL" | "AL" | "IC";

interface Seat {
  role?: Role;
  agent?: string;
  project?: string;
  domain?: string;
  team?: string;
  ticket?: string;
}

interface Work {
  slug: string;
  kind?: string;
  project?: string;
  domain?: string;
  team?: string;
  names: string[];
}

interface Home {
  domain?: string;
  team?: string;
  ticket?: string;
}

interface Book {
  domains: Set<string>;
  teams: Map<string, string | undefined>;
  names: Map<string, Home>;
}

const ROLES: readonly Role[] = ["EA", "DL", "SL", "AL", "IC"];
const Move = z.object({ from: z.string(), to: z.string() });
const Spawned = z.object({ key: z.string() });
const Settings = z.object({ projects: z.array(z.object({ key: z.string(), token: z.string() })).default([]) });
const Conversations = z.array(z.object({ key: z.string(), name: z.string().optional() }));
const Row = z.object({ value: z.string() });
const STAMP = /<!--\s*artifact\b([\s\S]*?)-->/;

const { values } = parseArgs({
  options: {
    home: { type: "string" },
    artifacts: { type: "string" },
    server: { type: "string" },
    dry: { type: "boolean", default: false },
  },
});

const expand = (path: string): string => (path.startsWith("~/") ? join(homedir(), path.slice(2)) : path);
const config = process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");
const home = expand(values.home ?? join(config, "sidecar"));
const artifacts = expand(values.artifacts ?? process.env.NOTES_ARTIFACTS ?? join(home, "artifacts"));
const server = (values.server ?? process.env.SIDECAR_URL ?? "http://localhost:4747").replace(/\/$/, "");

const fieldsOf = (text: string): Record<string, string> => {
  const block = STAMP.exec(text)?.[1] ?? "";
  const pairs = block.split("\n").flatMap((line) => {
    const hit = /^([a-z]+):\s*(.*)$/.exec(line.trim());
    return hit?.[1] && hit[2] ? [[hit[1], hit[2].trim()]] : [];
  });
  return Object.fromEntries(pairs);
};

const works = (): Work[] =>
  readdirSync(artifacts)
    .filter((name) => name.endsWith(".md"))
    .flatMap((name) => {
      const { slug, kind, project, domain, team, id, was } = fieldsOf(readFileSync(join(artifacts, name), "utf8"));
      if (!slug) return [];
      const names = [slug, id, ...(was ?? "").split(",")].flatMap((one) =>
        one?.trim() ? [one.trim().toLowerCase()] : [],
      );
      return [{ slug, kind, project, domain, team, names }];
    });

const isRole = (word: string): word is Role => ROLES.some((one) => one === word);

const isTeam = (work: Work): boolean => work.kind === "permanent" && !!work.domain;
const isTicket = (work: Work): boolean => !!work.project && work.kind !== "permanent" && work.kind !== "domain";

const bookOf = (project: string, all: Work[]): Book => {
  const theirs = all.filter((one) => one.project === project);
  const domains = theirs.filter((one) => one.kind === "domain");
  const teams = theirs.filter(isTeam);
  const book: Book = {
    domains: new Set(domains.flatMap((one) => one.domain ?? [])),
    teams: new Map(teams.map((one) => [one.slug, one.domain])),
    names: new Map(),
  };
  const claim = (names: string[], at: Home): void => {
    for (const name of names) if (!book.names.has(name)) book.names.set(name, at);
  };
  for (const one of domains) claim([...(one.domain ? [one.domain] : []), ...one.names], { domain: one.domain });
  for (const one of teams) claim(one.names, { team: one.slug });
  for (const one of theirs.filter(isTicket)) {
    const at = one.team && book.teams.has(one.team) ? { team: one.team } : { domain: one.domain };
    claim(one.names, { ...at, ticket: one.slug });
  }
  return book;
};

interface Placing {
  role: Role;
  book: Book;
}

const placed = ({ role, book }: Placing, at: Home): Home | undefined => {
  const ticket = at.ticket ? { ticket: at.ticket } : {};
  const domain = at.domain ?? (at.team ? book.teams.get(at.team) : undefined);
  const known = domain && book.domains.has(domain) ? { domain } : undefined;
  if (role === "DL" || role === "SL") return known && { ...known, ...ticket };
  if (at.team) return { team: at.team, ...ticket };
  return known && { ...known, ...ticket };
};

const homeOf = ({ role, book }: Placing, words: string[]): Home | undefined => {
  const at = words.indexOf(role);
  const spoken = [words[at + 1], ...words.slice(0, at).toReversed()].flatMap((one) => (one ? [one.toLowerCase()] : []));
  for (const name of spoken) {
    const named = book.names.get(name);
    const home = named && placed({ role, book }, named);
    if (home) return home;
  }
  const [only, ...more] = book.domains;
  return only && !more.length ? { domain: only } : undefined;
};

const isQa = (words: string[]): boolean => {
  const [team, slug, mark, ...rest] = words.slice(words.indexOf("IC") + 1);
  return !!team?.startsWith("qa") && !!slug && mark === "QA" && !rest.length;
};

const seatOf = (name: string, tokens: Map<string, string>): Seat | undefined => {
  const hit = /^\[([^\]]+)\]\s+(.+)$/.exec(name.trim());
  const project = hit?.[1] && tokens.get(hit[1]);
  if (!hit?.[2] || !project) return undefined;
  const words = hit[2].split(/\s+/);
  const role = words.find(isRole);
  if (!role) return { project };
  if (role === "EA") return { role, project };
  if (role === "IC" && isQa(words)) {
    const [team, ticket] = words.slice(words.indexOf("IC") + 1);
    return { role, agent: "qa", project, ...(team ? { team } : {}), ...(ticket ? { ticket } : {}) };
  }
  return { role, project, ...homeOf({ role, book: bookOf(project, all) }, words) };
};

const db = new DatabaseSync(join(home, "sidecar.db"));
db.exec("PRAGMA busy_timeout = 5000;");

const column = (sql: string): string[] =>
  z
    .array(Row)
    .parse(db.prepare(sql).all())
    .map(({ value }) => value);
const moves = column("select body as value from entries where stream = 'moves' order by id").map((body) =>
  Move.parse(JSON.parse(body)),
);
const latest = (key: string): string => {
  let now = key;
  for (const { from, to } of moves) if (from === now) now = to;
  return now;
};
const spawned = new Set(
  column("select data as value from events where topic = 'session.spawned'").map((data) =>
    latest(Spawned.parse(JSON.parse(data)).key),
  ),
);
const seated = new Set(column("select key as value from documents where kind = 'seat'").map(latest));

const settings = Settings.parse(JSON.parse(readFileSync(join(home, "config.json"), "utf8")));
const tokens = new Map(settings.projects.map(({ key, token }) => [token, key]));
if (!existsSync(artifacts)) throw new Error(`no artifacts folder at ${artifacts}`);
const all = works();
const conversations = Conversations.parse(await (await fetch(`${server}/api/sessions`)).json());

const written: [string, Seat][] = [];
for (const { key, name } of conversations) {
  if (!name || seated.has(key)) continue;
  const seat = seatOf(name, tokens);
  if (!seat || (!seat.role && !spawned.has(key))) continue;
  written.push([key, seat]);
}

const insert = db.prepare(
  "insert into documents (kind, key, at, value) values ('seat', ?, ?, ?) on conflict (kind, key) do nothing",
);
if (!values.dry) for (const [key, seat] of written) insert.run(key, Date.now(), JSON.stringify(seat));

const byRole = Object.groupBy(written, ([, seat]) => seat.role ?? "none");
const homeless = written.filter(([, seat]) => seat.role && seat.role !== "EA" && !seat.domain && !seat.team);
console.log(`${values.dry ? "would seat" : "seated"} ${written.length} of ${conversations.length} conversations`);
for (const [role, list] of Object.entries(byRole)) console.log(`  ${role}: ${list?.length ?? 0}`);
console.log(`  a role but no domain or team: ${homeless.length}`);
for (const [key, seat] of homeless) console.log(`    ${key} ${JSON.stringify(seat)}`);
