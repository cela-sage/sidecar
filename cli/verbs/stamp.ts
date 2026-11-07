import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { Sidecar } from "../../lib/sidecar/paths.ts";
import { Stamp } from "../../lib/sidecar/stamp.ts";

const USAGE = "sidecar stamp <slug> [--title t] [--description d] [--project p] [--state s] [--lead key] writes the stamp a workstream's lane reads, at the top of ~/.claude/sidecar/artifacts/<slug>.md";

const run = (argv: string[]): number => {
  const { values, positionals } = parseArgs({
    args: argv,
    options: {
      title: { type: "string" },
      description: { type: "string" },
      project: { type: "string" },
      state: { type: "string" },
      lead: { type: "string" },
      help: { type: "boolean" },
    },
    allowPositionals: true,
  });
  const { help, ...fields } = values;
  const [slug] = positionals;
  if (help || !slug) {
    (help ? console.log : console.error)(USAGE);
    return help ? 0 : 2;
  }
  const file = join(Sidecar.artifacts(), `${slug}.md`);
  if (!existsSync(file)) {
    console.error(`no ${file}`);
    return 1;
  }
  const updated = new Date().toLocaleDateString("en-CA");
  writeFileSync(file, Stamp.write(readFileSync(file, "utf8"), { slug, updated, ...fields }));
  console.log(file);
  return 0;
};

export const StampCommand = { run };
