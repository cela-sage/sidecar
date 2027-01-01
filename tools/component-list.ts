import { readFileSync, writeFileSync } from "node:fs";
import { union } from "es-toolkit";
import { InkRegistry, type InkShape } from "../shared/utils/markdown/index.ts";

const RULE = new URL("../rules/sidecar.md", import.meta.url);
const OPENS = "Records and status are comark components";
const CLOSES = "repeated on the card correcting it.";

const propsOf = ({ acts, flags = {}, props }: InkShape): string => {
  const keys = Object.entries(props.shape).filter(([key]) => !acts || key !== "id");
  const required = keys.flatMap(([key, schema]) => (schema.isOptional() ? [] : [flags[key]?.[0] ?? key]));
  const bare = Object.values(flags).flatMap(([first]) => (first ? [first] : []));
  const words = union(bare, required);
  if (!words.length && keys.length > 2) return `{${keys.map(([key]) => key).join("|")}}`;
  return words.length ? `{${words.join(" ")}}` : "";
};

const signatureOf = (name: string, entry: InkShape): string => {
  const notes: Partial<Record<string, string>> = { "ticket-action": "whose `in` is a team or a domain" };
  if (entry.ink === "DiffBlock") return "a `diff` fence with `file=`";
  const mark = entry.form === "inline" ? ":" : "::";
  const text = entry.form === "inline" && entry.content === "text" ? "[]" : "";
  const row = InkRegistry.names.find((one) => InkRegistry.entries[one].parent === name);
  const inside = entry.lines ?? (row ? `:::${row}` : undefined);
  const note = notes[name];
  return `\`${mark}${name}${propsOf(entry)}${text}\`${inside ? ` of \`${inside}\`` : ""}${note ? `, ${note}` : ""}`;
};

const listed = InkRegistry.names.flatMap((name) => {
  const entry: InkShape = InkRegistry.entries[name];
  const written = InkRegistry.isWritten(entry) || entry.ink === "DiffBlock";
  return written && !entry.parent && entry.slash ? [{ signature: signatureOf(name, entry), acts: entry.acts }] : [];
});

const drawn = listed.flatMap((one) => (one.acts ? [] : [one.signature]));
const asks = listed.flatMap((one) => (one.acts ? [one.signature] : []));
const list = [
  `${OPENS}, with props as \`key="value"\` or a bare flag. A block closes on \`::\`, and anything else draws as written.`,
  [
    `- **To show:** ${drawn.join(", ")}.`,
    `- **To ask:** ${asks.join(", ")}. Each takes a new random \`id\` of 4 to 8 lowercase letters and digits, ${CLOSES}`,
  ].join("\n"),
].join("\n\n");

const rule = readFileSync(RULE, "utf8");
const from = rule.indexOf(OPENS);
const to = rule.indexOf(CLOSES, from) + CLOSES.length;
if (from < 0 || to < CLOSES.length) throw new Error(`rules/sidecar.md has no list opening on "${OPENS}"`);
const next = `${rule.slice(0, from)}${list}${rule.slice(to)}`;

if (!process.argv.includes("--check")) writeFileSync(RULE, next);
else if (next !== rule) {
  console.error("rules/sidecar.md lists other components than the registry holds, so run node tools/component-list.ts");
  process.exit(1);
}
