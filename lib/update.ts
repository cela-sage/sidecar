import z from "zod";
import { AppRelease } from "../shared/types/update.ts";
import { Desktop } from "./desktop.ts";
import { Env } from "./env.ts";

const ANSWERS_MS = 15_000;

const Feed = z.object({
  currentRelease: z.string(),
  releases: z.array(z.object({ version: z.string(), updateTo: AppRelease })),
});

const feedOf = (team: string): string =>
  `${Env.update.site}/updates/${process.platform}/${process.arch}/${team}/RELEASES.json`;

const latest = async (team = Desktop.signature.team): Promise<AppRelease | undefined> => {
  const reply = await fetch(feedOf(team), { signal: AbortSignal.timeout(ANSWERS_MS) });
  if (reply.status === 404) return undefined;
  if (!reply.ok) throw new Error(`${feedOf(team)} answered ${reply.status}`);
  const { currentRelease, releases } = Feed.parse(await reply.json());
  return releases.find(({ version }) => version === currentRelease)?.updateTo;
};

export const Releases = { byHand: `${Env.update.site}/download`, latest };
