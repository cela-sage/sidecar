import { readFileSync } from "node:fs";

const MAX_CHARS = 9500;
const { length } = readFileSync(new URL("../rules/sidecar.md", import.meta.url), "utf8");

if (length > MAX_CHARS) {
  console.error(
    `rules/sidecar.md runs ${length} characters and holds ${MAX_CHARS}, because past 10,000 Claude Code gives the model a path and the first 2,000`,
  );
  process.exit(1);
}
