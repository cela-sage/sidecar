import z from "zod";
import { AppRelease } from "../shared/types/update.ts";
import { Desktop } from "./desktop.ts";
import { Env } from "./env.ts";

const ANSWERS_MS = 15_000;

const Feed = z.object({
  currentRelease: z.string(),
  releases: z.array(z.object({ version: z.string(), updateTo: AppRelease })),
});

// Each team that signs has a feed of its own, so an app is only ever offered what its signature lets it take.
const feedOf = (team: string): string =>
  `${Env.update.site}/updates/${process.platform}/${process.arch}/${team}/RELEASES.json`;

/** The newest release for the apps that trust `team` last, or nothing where none is out yet. */
const latest = async (team = Desktop.signature.team): Promise<AppRelease | undefined> => {
  const reply = await fetch(feedOf(team), { signal: AbortSignal.timeout(ANSWERS_MS) });
  if (reply.status === 404) return undefined;
  if (!reply.ok) throw new Error(`${feedOf(team)} answered ${reply.status}`);
  const { currentRelease, releases } = Feed.parse(await reply.json());
  return releases.find(({ version }) => version === currentRelease)?.updateTo;
};

/** Sidecar's own releases, as the site tells them. */
export const Releases = { byHand: `${Env.update.site}/download`, latest };
