import { homedir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { parseArgs } from "node:util";
import z from "zod";
import { Notices } from "../../shared/utils/notice.ts";

const Row = z.object({ id: z.string(), body: z.string() });
const Mention = z.looseObject({ what: z.string(), detail: z.looseObject({ text: z.string() }) });

const { values } = parseArgs({
  options: {
    home: { type: "string" },
    dry: { type: "boolean", default: false },
  },
});

const config = process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");
const db = new DatabaseSync(join(values.home ?? join(config, "sidecar"), "sidecar.db"));

const rows = z.array(Row).parse(db.prepare("select id, body from asks where kind = 'mention'").all());
const changed = rows.flatMap(({ id, body }) => {
  const ask = Mention.parse(JSON.parse(body));
  const what = Notices.raisedText(ask.detail.text);
  return what === ask.what ? [] : [{ id, was: ask.what, body: JSON.stringify({ ...ask, what }) }];
});

console.log(`${changed.length} of ${rows.length} raises open on a handle the bell kept`);
for (const { id, was } of changed) console.log(`  ${id}  ${was.slice(0, 60)}`);
if (!values.dry) {
  const write = db.prepare("update asks set body = ? where id = ?");
  for (const { id, body } of changed) write.run(body, id);
  console.log("written");
}
