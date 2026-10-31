#!/usr/bin/env -S node --experimental-strip-types
import { appendFileSync } from "node:fs";

appendFileSync(process.env.START_LOG ?? "", `${JSON.stringify(process.argv.slice(2))}\n`);
console.log("backgrounded aabbccdd");
