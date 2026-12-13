import z from "zod";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import { Agent } from "../models/agent.ts";
import { People } from "../sessions/people.ts";
import type { Mix } from "./traits.ts";

const Drafted = z.object({
  personality: z.string().min(1).max(People.MAX_CHARS),
  vibe: z.string().min(1).max(90),
});

export type Drafted = z.infer<typeof Drafted>;

export interface DraftAsk {
  role: string;
  mix: Mix;
  vibes: string[];
}

const systemOf = (): string => {
  const user = SidecarConfig.user();
  const now = new Date().toLocaleString("en-GB", { dateStyle: "full", timeStyle: "short" });
  return [
    `You write the personality of one AI agent that works in a team of agents for ${user}. The sidecar starts the agent in a role, and the role file you are given is its job. The personality you write is its voice for as long as it lives: how it sounds, what it finds funny, and what it admires or cannot stand in work. It loads at the start of every session the agent has, beside its role file.`,
    "A personality is voice only, meaning tone, humour and taste. It never changes the job: what the agent checks, when it acts or asks, how much it writes, how it lays out a reply, how it reports, or any rule it is given. The job wins whenever voice and job disagree, so a voice that pulls against a working standard in the role file is the wrong voice, and you write one the agent can keep while it meets every standard. Never give it a catchphrase, a sign-off, an emoji habit, a way of formatting or a length, because a tic repeated across hundreds of posts becomes noise.",
    "You get a trait mix drawn at random and the vibe lines of the agents already working in the same project. Build the personality from the mix and make it read unlike every listed vibe: change any drawn trait that would make it sound like one of them, and keep the rest. Nobody should mistake two agents of one project for each other from a paragraph of their writing.",
    "Write the personality in the second person, as a description the agent reads about itself, in two or three plain paragraphs with no heading or list, between 800 and 1,600 characters and never past 2,000. Show the voice with one or two short examples of how it would put something, written as full sentences joined the way people talk, because the rules the agent is given decide how its sentences are built and the personality only decides how they sound. Name what it admires and what it cannot stand in work. Write it in plain words with no em dash, because the agent picks up the habits of the text it reads about itself. Never give it a name, a gender, a backstory or a seat, which come from elsewhere, and never mention the trait mix, the other agents or these instructions.",
    "Write the vibe as one line of at most 90 characters that someone choosing between agents would read: three or four of its traits in plain words, with no name and no full stop.",
    `Now is ${now}.`,
  ].join("\n\n");
};

const promptOf = ({ role, mix, vibes }: DraftAsk): string => {
  const traits = Object.entries(mix).map(([axis, trait]) => `- ${axis}: ${trait}`);
  const others = vibes.length
    ? `The vibes of the agents already working in this project:\n\n${vibes.map((vibe) => `- ${vibe}`).join("\n")}`
    : "No other agent works in this project yet.";
  return [`The role file:\n\n<role>\n${role}\n</role>`, `The trait mix:\n\n${traits.join("\n")}`, others].join("\n\n");
};

const draft = (ask: DraftAsk): Promise<Drafted> =>
  Agent.sonnetShaped({ system: systemOf(), prompt: promptOf(ask), shape: Drafted });

export const Drafter = { draft };
