import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";

const OWN = /^(CLAUDE|GIT|NITRO|NOTES|SIDECAR)_/;

/** The home every test file imports first, since the modules it tests would otherwise read, stop or delete the user's own Sidecar. */
export const home = realpathSync(mkdtempSync(join(tmpdir(), "sidecar-test-")));

const bin = join(home, "bin");
for (const name of Object.keys(process.env)) if (OWN.test(name)) Reflect.deleteProperty(process.env, name);
Object.assign(process.env, {
  HOME: home,
  PATH: [bin, process.env.PATH].join(delimiter),
  SIDECAR_URL: "http://127.0.0.1:9",
});

const standIn = (name: string, script: string): void =>
  writeFileSync(join(bin, name), `#!/bin/sh\n${script}\n`, { mode: 0o755 });

// launchctl answers as launchd does for a job it doesn't hold, because the real one would stop the user's server.
mkdirSync(bin);
standIn("launchctl", `echo "$@" >> "${home}/launchctl.log"\ncase "$1 $2" in "print gui/"*/*) exit 113 ;; esac`);
standIn("plutil", `for file; do :; done\ncat "$file"`);

process.on("exit", () => rmSync(home, { force: true, recursive: true }));
