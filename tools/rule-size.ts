import { readFileSync } from "node:fs";
import { RuleStore } from "../lib/sidecar/rules.ts";

const { length } = readFileSync(new URL("../rules/sidecar.md", import.meta.url), "utf8");

if (length > RuleStore.MAX_CHARS) {
  console.error(
    `rules/sidecar.md runs ${length} characters and holds ${RuleStore.MAX_CHARS}, because past 10,000 Claude Code gives the model a path and the first 2,000`,
  );
  process.exit(1);
}
