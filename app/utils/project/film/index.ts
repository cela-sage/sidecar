import { create } from "./create";
import { domains } from "./domains";
import { lead } from "./lead";
import { name } from "./name";
import { open } from "./open";
import { reading } from "./reading";
import { teams } from "./teams";

export type { Mark } from "./name";
export type { Move } from "./open";
export { readingPace } from "./pace";

/** The liquid films of onboarding, each drawn over the screen it ends as. */
export const ProjectFilms = { create, domains, lead, name, open, reading, teams };
