import { execFileSync, spawnSync } from "node:child_process";
import { closeSync, openSync, readSync, statSync } from "node:fs";
import { sign as signApp } from "@electron/osx-sign";
import z from "zod";
import { Desktop } from "../lib/desktop.ts";
import { Json } from "../lib/json.ts";
import { Env } from "../lib/env.ts";

export interface Signer {
  hash: string;
  kind: "developer-id" | "development" | "ad-hoc";
}

// Apple notarizes only Developer ID, and any Apple identity keeps one designated requirement across builds, so a privacy grant survives an update.
const identity = (): Signer => {
  const { stdout } = spawnSync("security", ["find-identity", "-v", "-p", "codesigning"], { encoding: "utf8" });
  const kinds = [
    ["developer-id", "Developer ID Application"],
    ["development", "Apple Development"],
  ] as const;
  for (const [kind, name] of kinds) {
    const hash = new RegExp(`\\b([0-9A-F]{40}) "${name}: `).exec(stdout)?.[1];
    if (hash) return { hash, kind };
  }
  return { hash: "-", kind: "ad-hoc" };
};

const isMachO = (file: string): boolean => {
  const magics = new Set([0xfeedface, 0xfeedfacf, 0xcefaedfe, 0xcffaedfe, 0xcafebabe, 0xbebafeca]);
  const head = Buffer.alloc(4);
  const fd = openSync(file, "r");
  readSync(fd, head, 0, 4, 0);
  closeSync(fd);
  return magics.has(head.readUInt32BE(0));
};

// The server's Node skips library validation, because a checkout's native modules carry ad hoc signatures it would refuse.
const sign = async (app: string, who: Signer): Promise<void> => {
  const node = Desktop.launcher.node(app);
  const timestamp = who.kind === "ad-hoc" ? "none" : undefined;
  await signApp({
    app,
    batchCodesignCalls: true,
    identity: who.hash,
    identityValidation: false,
    ignore: (file) => statSync(file).isFile() && !isMachO(file),
    optionsForFile: (file) =>
      file === node
        ? {
            additionalArguments: ["--identifier", Desktop.launcher.id],
            entitlements: ["com.apple.security.cs.allow-jit", "com.apple.security.cs.disable-library-validation"],
            timestamp,
          }
        : { timestamp },
    platform: "darwin",
    preAutoEntitlements: false,
  });
  console.info(`signed ${app} as ${who.kind} with the hardened runtime`);
};

// Apple notarizes only a Developer ID signature, with the credentials notarytool store-credentials keeps in the keychain.
const notarize = (image: string, who: Signer): void => {
  const profile = Env.build.notaryProfile;
  if (who.kind !== "developer-id") return console.info(`not notarized, because Apple notarizes only Developer ID`);
  const keychain = ["--keychain-profile", profile];
  if (spawnSync("xcrun", ["notarytool", "history", ...keychain], { stdio: "ignore" }).status)
    return console.info(`not notarized, because the keychain holds no notarytool profile ${profile}`);
  execFileSync("codesign", ["--sign", who.hash, "--timestamp", image], { stdio: "inherit" });
  const submit = ["notarytool", "submit", image, ...keychain, "--wait", "--output-format", "json"];
  const { stdout, stderr } = spawnSync("xcrun", submit, { encoding: "utf8" });
  const done = Json.parse(z.object({ id: z.string(), status: z.string() }), stdout);
  if (!done) throw new Error(`notarytool did not answer: ${stderr || stdout}`);
  if (done.status !== "Accepted") {
    const log = spawnSync("xcrun", ["notarytool", "log", done.id, ...keychain], { encoding: "utf8" }).stdout;
    throw new Error(`notarization ${done.status}: ${log}`);
  }
  execFileSync("xcrun", ["stapler", "staple", image], { stdio: "inherit" });
};

export const Signing = { identity, notarize, sign };
