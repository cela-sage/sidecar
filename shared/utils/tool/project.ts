import z from "zod";
import { Palette } from "../look/palette.ts";
import { Voices } from "../project/voice.ts";
import type { Tool } from "./act.ts";

const Words = z.string().trim().min(1);

const project = Words.describe("The key of the project");

const LEADS = ["EA", "PL"] as const;

export const ProjectTool = {
  name: "project",
  title: "Change a project",
  hint: "a project's name, icon, color, folders, lead and voice, a new project, or one to remove",
  words:
    "Changes a project when the user asks for it, and only then. Chief of Staff changes any project, and a Project Lead its own. `do` says what:",
  acts: {
    change: {
      words:
        "changes what you give, at once. `draw` has an icon drawn, such as “a girl with long hair”, and waits for it. `add` with `remove` puts one folder in the place of another, for one that was moved, and the agents that worked there move along",
      seats: LEADS,
      takes: {
        project,
        name: Words.optional(),
        tag: Words.optional().describe("The short word its tickets start with"),
        icon: Words.optional().describe("An emoji or the name of an Ink icon"),
        draw: Words.optional().describe("What an icon of its own shows"),
        image: Words.optional().describe("The full path of a picture to use as its icon"),
        color: Palette.Given.optional().describe(
          `auto for the color of its logo, # with six hex digits, or one of ${Palette.COLORS.join(", ")}`,
        ),
        lead: Words.optional().describe("The name of its lead, one word nobody else there has, or auto"),
        voice: Words.optional().describe(
          `How its lead texts: ${Voices.NAMES.join(", ")}, which are short and warm, excited, without filler, full of details and teasing, or how the user described it`,
        ),
        add: Words.optional().describe("The full path of a folder to work in too"),
        remove: Words.optional().describe("The full path of a folder to take out"),
      },
    },
    folders: {
      words: "opens the folder picker in the user's window, where they named no folder",
      seats: LEADS,
      takes: { project },
    },
    onboard: {
      words:
        "reads the project again, and writes the domains and rules it lacks. What is there stays. It takes minutes, and you hear here what came of it",
      seats: LEADS,
      takes: { project, told: Words.optional().describe("The user's words that ask for it, which you have to give") },
    },
    remove: {
      words:
        "asks the user for it on Touch ID and waits a minute for the answer. Its agents stop, its teams and domains are archived and its folders stay. Ask them in words first, unless they just asked you",
      seats: LEADS,
      takes: { project, reason: Words.optional().describe("Why, which the user reads and you have to give") },
    },
    new: { words: "opens New project in the user's window, where they pick its folders", seats: ["EA"], takes: {} },
  },
} as const satisfies Tool;
