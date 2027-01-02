import z from "zod";
import { PersonalityForm } from "../personality.ts";
import type { Tool } from "./act.ts";

const { FIELDS, Form } = PersonalityForm;
const KEEPERS = ["EA", "PL", "DL", "AL", "IC"] as const;

const lineOf = (name: Exclude<keyof typeof FIELDS, "savage">): z.ZodOptional<typeof Form.shape.sounds> =>
  Form.shape[name].optional().describe(FIELDS[name].asks);

export const PersonalityTool = {
  name: "personality",
  title: "Change a personality",
  hint: "how an agent sounds: how savage it is, and what it does with a joke, an angry user, good news or a mistake",
  words:
    "Changes lines of your personality when the user wants you to text another way, and only then. Give their words in `told` and the lines their wish changes, such as `savage` and `jokes` for “roast me more”, and leave the others. A line says what you do in that moment and never the words, because you would repeat them. It holds from your next message on, and a Domain Lead's holds for everyone in its domain. With nothing given it reads all your lines.",
  acts: {
    personality: {
      words: "",
      seats: KEEPERS,
      takes: {
        of: z
          .string()
          .trim()
          .min(1)
          .optional()
          .describe(
            "The key of another agent, for Chief of Staff and for a Project Lead in its own project. Without it, yours",
          ),
        told: Form.shape.told.describe("What the user said, word for word, which a change needs"),
        sounds: lineOf("sounds"),
        savage: Form.shape.savage
          .optional()
          .describe(`${FIELDS.savage.asks}. unfiltered only when the user asks for no filter`),
        reacts: lineOf("reacts"),
        jokes: lineOf("jokes"),
        angry: lineOf("angry"),
        celebrates: lineOf("celebrates"),
        disagrees: lineOf("disagrees"),
        mistakes: lineOf("mistakes"),
        taste: lineOf("taste"),
      },
    },
  },
} as const satisfies Tool;
