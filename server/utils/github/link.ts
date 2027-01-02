import z from "zod";
import { Github } from "../../../lib/github.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { type GithubSeen, GithubState } from "../../../shared/types/github.ts";
import { GithubLink, type GithubRef } from "../../../shared/utils/github.ts";
import * as Events from "../../db/events.ts";
import { githubLooks } from "./looks.ts";

const Seen = z.object({
  at: z.number(),
  kind: z.enum(["issue", "run"]),
  of: z.string(),
  state: z.enum(GithubState),
  title: z.string(),
  url: z.string(),
}) satisfies z.ZodType<GithubSeen>;

const MOVING = new Set<GithubState>(["open", "running"]);

const refOf = (of: string): GithubRef => {
  const ref = GithubLink.refOf(of);
  if (!ref) throw new Refusal(`${of} is no issue and no run on GitHub`, 2);
  return ref;
};

const looks = githubLooks<GithubSeen>({
  changed: ({ of }) => Events.publish({ topic: "github.changed", data: { of } }),
  isOver: ({ state }) => !MOVING.has(state),
  kind: "github",
  read: (of) => Github.link(refOf(of)),
  schema: Seen,
});

const view = (given: string): Promise<GithubSeen> => looks.view(GithubLink.nameOf(refOf(given)));

export const GithubLinks = { view };
