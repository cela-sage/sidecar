import { parseArgs } from "node:util";
import { Leftovers } from "./leftovers.ts";

const { values } = parseArgs({ options: { dry: { type: "boolean", default: false } } });

const swept = Leftovers.sweep({ dry: values.dry });
console.log(Leftovers.describe(swept, values.dry));
for (const pid of swept.stopped) console.log(`  daemon ${pid}`);
