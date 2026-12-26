import { Desktop } from "../lib/desktop.ts";
import { AppPlace } from "./app-place.ts";

const [built] = process.argv.slice(2);
if (!built) throw new Error("name the built app to put in place");
await AppPlace.put({ app: Desktop.app(), built });
