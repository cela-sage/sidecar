import { leave } from "../leave";
import { create } from "./create";
import { domains } from "./domains";
import { lead } from "./lead";
import { name } from "./name";
import { open } from "./open";
import { reading } from "./reading";
import { rise } from "./rise";
import { teams } from "./teams";

export type { Mark } from "./name";
export type { Move } from "./open";
export { readingPace } from "./pace";
export { RISE, type Rise } from "./rise";

/** The liquid films of a project as it is made and as it goes, each drawn over the screen it ends as. */
export const ProjectFilms = { create, domains, lead, leave, name, open, reading, rise, teams };
