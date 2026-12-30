import { resolve } from "node:path";
import { filled } from "../../../shared/utils/filled.ts";
import { ServerCall } from "../../client.ts";
import type { Run, Values } from "./index.ts";
import { AskOptions } from "./options.ts";

type Input = (run: Run & { text: string }) => Record<string, unknown>;

const NO_TESTER = "none";
const THOUSANDS = /^(\d+)k$/i;

const testersOf = (given: string): string[] =>
  given === NO_TESTER ? [] : given.split(",").map((one) => one.trim().toLowerCase());

const tokensOf = (size = ""): number => {
  const [, thousands] = THOUSANDS.exec(size) ?? [];
  return thousands ? Number(thousands) * 1000 : Number(size);
};

const asked: Input = ({ text, values }) => {
  const options = AskOptions.of(values.options);
  return { text, ...filled({ quote: values.quote }), ...(options.length ? { options } : {}) };
};

const onAgent: Input = ({ words: [agent] }) => ({ agent });

const set =
  (field: string): Input =>
  ({ text }) => ({ do: "set", [field]: text });

const INPUTS: Record<string, Input> = {
  allocate: ({ words: [agent, size] }) => ({ agent, tokens: tokensOf(size) }),
  assign: set("domain"),
  back: ({ text }) => ({ text }),
  comment: ({ text, values: { attach = [], kind } }) => {
    if (!text && !attach.length) return { do: "comments" };
    return { ...filled({ text, kind }), ...(attach.length ? { attach: attach.map((one) => resolve(one)) } : {}) };
  },
  confirm: onAgent,
  decide: ({ text, values: { thread, told } }) =>
    told ? { told, ...filled({ thread }) } : { do: "answer", text, ...filled({ thread }) },
  describe: ({ text, values: { clear } }) => ({
    do: "set",
    ...(clear ? { description: "" } : filled({ description: text })),
  }),
  done: () => ({}),
  escalate: asked,
  hire: ({ text }) => ({ text }),
  invite: onAgent,
  judge: ({ text, values: { pick, settle, thread } }) => ({
    ...filled({ settle, text, thread }),
    ...(pick ? { pick: Number(pick) } : {}),
  }),
  label: set("label"),
  pass: ({ text }) => filled({ text }),
  priority: set("priority"),
  raise: onAgent,
  rename: set("title"),
  state: ({ words: [state], values: { on, reason, testing } }) => ({
    state,
    ...filled({ on, reason }),
    ...(testing ? { testing: testersOf(testing) } : {}),
  }),
  team: set("team"),
  uninvite: onAgent,
};

const isVerb = (verb: string): boolean => Object.hasOwn(INPUTS, verb);

const run = (verb: string, asking: Run): Promise<number> => {
  const input = INPUTS[verb]?.({ ...asking, text: asking.words.join(" ").trim() });
  return ServerCall.tool("task", { do: verb, slug: ServerCall.givenOf(asking.slug), ...input });
};

const read = (slug: string): Promise<number> => ServerCall.tool("task", { do: "read", slug: ServerCall.givenOf(slug) });

// A script reads the new slug from stdout, so where the ticket went stands apart from it.
const create = async (title: string, values: Values): Promise<number> => {
  const { bug, description, domain, parent, permanent } = values;
  const asked = { do: "new", title, cwd: process.cwd(), ...filled({ bug, description, domain, parent, permanent }) };
  const [slug = "", ...where] = (await ServerCall.told("task", asked)).split("\n");
  console.log(slug);
  if (where.length) console.error(where.join("\n"));
  return 0;
};

export const TaskVerbs = { create, isVerb, read, run };
