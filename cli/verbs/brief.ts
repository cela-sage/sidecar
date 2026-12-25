import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../lib/refusal.ts";
import type {
  Brief,
  BriefCard,
  BriefDigest,
  BriefPerson,
  BriefWaiting,
  BriefWorkstream,
} from "../../shared/types/brief.ts";
import { filled } from "../../shared/utils/filled.ts";
import { ServerCall } from "../client.ts";
import { isObject } from "../../lib/text.ts";

const USAGE = `usage: sidecar brief [--since <yyyy-mm-dd>] [--json]
  one card per project, or for a Chief of Staff its own project's card and the unassigned tickets: what it is
  for, who is accountable and whether they are online, its domains and workstreams with their state, what waits
  on you, your decisions since the date (a week back by default) and a digest of each channel since its
  project's Chief of Staff last read it`;

const personText = ({ seat, name, key, presence }: BriefPerson): string => `${seat} ${name} ${key} ${presence}`;

const WAITING: { [K in BriefWaiting["kind"]]: (one: Extract<BriefWaiting, { kind: K }>) => string } = {
  raise: ({ slug, post, by, text }) => `raise #${slug} ${post} by ${by}: ${text}`,
  escalation: ({ slug, n, by, text, options, verdict }) =>
    `escalation #${slug} ${n}${by ? ` by ${by}` : ""}: ${text}${options.length ? ` (options: ${options.join(" | ")})` : ""}${verdict ? ` · Domain Lead's verdict: ${verdict}` : ""}`,
  hire: ({ slug, n, by, text }) => `hire #${slug} ${n}${by ? ` by ${by}` : ""}: ${text}`,
  finished: ({ slug, title }) => `finished, waits on your mark: #${slug} ${title}`,
  note: ({ slug, text }) => `note #${slug}: ${text}`,
  prompt: ({ key, name, text }) => `prompt ${name} ${key}: ${text}`,
};

const waitingOf = <K extends BriefWaiting["kind"]>(kind: K, one: Extract<BriefWaiting, { kind: K }>): string =>
  WAITING[kind](one);

const waitingText = (one: BriefWaiting): string => waitingOf(one.kind, one);

const workstreamText = ({ slug, state, isPermanent, crew }: BriefWorkstream): string => {
  const people = crew.map(personText).join(", ");
  return `#${slug} [${state}]${isPermanent ? " permanent" : ""}${people ? ` · ${people}` : ""}`;
};

const DIGEST: { [K in BriefDigest["state"]]: (one: Extract<BriefDigest, { state: K }>) => string[] } = {
  written: ({ lines }) => lines.map(({ text, ids }) => `      ${text}${ids.length ? ` [${ids.join(",")}]` : ""}`),
  pending: () => ["      digest still being written, ask for the brief again in a moment"],
  failed: ({ reason }) => [`      digest failed: ${reason}`],
};

const digestOf = <K extends BriefDigest["state"]>(state: K, one: Extract<BriefDigest, { state: K }>): string[] =>
  DIGEST[state](one);

const digestText = (one: BriefDigest): string[] => [`    #${one.slug} ${one.posts} new`, ...digestOf(one.state, one)];

const section = (heading: string, lines: string[]): string[] => (lines.length ? [`  ${heading}`, ...lines] : []);

const purposeLines = ({ key, purpose, purposeSource }: BriefCard): string[] => {
  if (purpose) return [`  purpose (${purposeSource}): ${purpose}`];
  return key ? ["  purpose: unknown"] : [];
};

const cardText = (card: BriefCard): string[] => {
  const label = card.key ? `${card.name} [${card.key}]` : card.name;
  const domains = card.domains.flatMap(({ name, teams }) => [
    `    domain ${name}`,
    ...teams.map((one) => `      ${workstreamText(one)}`),
  ]);
  return [
    `## ${label}`,
    ...purposeLines(card),
    ...section(
      "accountable",
      card.accountable.map((one) => `    ${personText(one)}`),
    ),
    ...section("domains and teams", domains),
    ...section(
      "workstreams",
      card.workstreams.map((one) => `    ${workstreamText(one)}`),
    ),
    ...section(
      `waits on you (${card.waiting.length})`,
      card.waiting.map((one) => `    ${waitingText(one)}`),
    ),
    ...section(
      "your decisions",
      card.decisions.map(({ at, slug, text }) => `    ${at.slice(0, 10)} #${slug}: ${text}`),
    ),
    ...section("channels since the last read", card.digests.flatMap(digestText)),
    ...(card.quiet.length ? [`  no new posts: ${card.quiet.map((slug) => `#${slug}`).join(" ")}`] : []),
    "",
  ];
};

const text = ({ now, since, cards }: Brief): string =>
  [`brief · ${now} · decisions since ${since.slice(0, 10)}`, "", ...cards.flatMap(cardText)].join("\n");

const Asked = z.custom<Brief>((value) => isObject(value) && "cards" in value);

const ask = (since?: string): Promise<Brief> =>
  ServerCall.post({
    address: ServerCall.loopback,
    path: "/api/cli/brief",
    body: { session: ServerCall.sessionOf(), ...filled({ since }) },
    reply: Asked,
    isOnce: true,
  });

const run = async (args: string[]): Promise<number> => {
  const { values } = parseArgs({
    args,
    options: { since: { type: "string" }, json: { type: "boolean" }, help: { type: "boolean" } },
  });
  if (values.help) return (console.log(USAGE), 0);
  if (values.since && !z.iso.date().safeParse(values.since).success) {
    console.error(`--since takes a date as yyyy-mm-dd\n\n${USAGE}`);
    return 2;
  }
  const brief = await ask(values.since).catch((error: unknown) => {
    if (!(error instanceof Refusal)) throw error;
    console.error(error.message);
    return undefined;
  });
  if (!brief) return 1;
  console.log(values.json ? JSON.stringify(brief, undefined, 2) : text(brief));
  return 0;
};

export const BriefCommand = { run };
