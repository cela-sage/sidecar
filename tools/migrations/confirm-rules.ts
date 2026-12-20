import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

const MARK = "<!-- draft -->\n";

const { values } = parseArgs({
  options: {
    home: { type: "string" },
    dry: { type: "boolean", default: false },
  },
});

const config = process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");
const projects = join(values.home ?? join(config, "sidecar"), "projects");

const rules = readdirSync(projects, { recursive: true, encoding: "utf8" })
  .filter((path) => path.endsWith("rule.md"))
  .map((path) => join(projects, path));

const marked = rules.filter((path) => readFileSync(path, "utf8").startsWith(MARK));

console.log(`${rules.length} rules, ${marked.length} still marked as drafts are confirmed`);
for (const path of marked) console.log(`  ${path}`);

if (!values.dry) {
  for (const path of marked) writeFileSync(path, readFileSync(path, "utf8").slice(MARK.length));
  console.log("written");
}
