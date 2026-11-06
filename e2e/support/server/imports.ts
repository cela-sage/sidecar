import { appendFileSync } from "node:fs";
import { registerHooks } from "node:module";

const root = new URL("../../../../server/", import.meta.url).href;
const log = process.env.SIDECAR_SERVER_IMPORTS;

registerHooks({
  load: (url, context, next) => {
    if (log && url.startsWith(root)) appendFileSync(log, `${url}\n`);
    return next(url, context);
  },
});
