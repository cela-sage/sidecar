import { execFileSync, spawnSync } from "node:child_process";
import { X509Certificate } from "node:crypto";
import { closeSync, openSync, readSync, statSync } from "node:fs";
import { sign as signApp } from "@electron/osx-sign";
import z from "zod";
import { Desktop } from "../lib/desktop.ts";
import { Json } from "../lib/json.ts";
import { Env } from "../lib/env.ts";

type SignerKind = "developer-id" | "development" | "ad-hoc";

export interface Signer {
  hash: string;
  kind: SignerKind;
  /** As the keychain names it, "Developer ID Application: Ada Lovelace (AB12CD34EF)". */
  name: string;
  team: string;
}

const AD_HOC: Signer = { hash: "-", kind: "ad-hoc", name: "ad hoc", team: "" };

const KINDS: Record<string, SignerKind> = {
  "Apple Development": "development",
  "Developer ID Application": "developer-id",
};

const security = (...args: string[]): string =>
  spawnSync("security", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).stdout;

const teamsByHash = (): Map<string, string> => {
  const printed = Object.keys(KINDS).map((name) => security("find-certificate", "-a", "-c", name, "-p"));
  const pems = printed.join("\n").match(/-----BEGIN[^-]+-----[^-]+-----END[^-]+-----/g) ?? [];
  return new Map(
    pems.map((pem) => {
      const { fingerprint, subject } = new X509Certificate(pem);
      return [fingerprint.replaceAll(":", ""), /^OU=(.+)$/m.exec(subject)?.[1] ?? ""];
    }),
  );
};

/** Every Apple identity this Mac can sign with. */
const identities = (): Signer[] => {
  const teams = teamsByHash();
  const valid = security("find-identity", "-v", "-p", "codesigning");
  return [...valid.matchAll(/\b([0-9A-F]{40}) "(([^:"]+): [^"]+)"/g)].flatMap(([, hash = "", name = "", type = ""]) => {
    const kind = KINDS[type];
    return kind ? [{ hash, kind, name, team: teams.get(hash) ?? "" }] : [];
  });
};

const { teams: trusted } = Desktop.signature;
const isTrusted = ({ team }: Signer): boolean => trusted.includes(team);

// Apple notarizes only Developer ID, so where a team has both it signs with that one.
const best = (held: Signer[]): Signer | undefined =>
  held.toSorted(
    (a, b) =>
      trusted.indexOf(b.team) - trusted.indexOf(a.team) ||
      Number(b.kind === "developer-id") - Number(a.kind === "developer-id"),
  )[0];

/** What signs a build here: the newest team Sidecar trusts, or any identity there is where it trusts none of them. */
const identity = (): Signer => best(identities()) ?? AD_HOC;

/** What signs for one team, for the apps that trust no newer one. */
const identityOf = (team: string): Signer | undefined => best(identities().filter((one) => one.team === team));

/** A Developer ID this Mac has that Sidecar does not trust yet, as a paid developer account brings. */
const newcomer = (): Signer | undefined =>
  identities().find((one) => one.kind === "developer-id" && !!one.team && !isTrusted(one));

const isMachO = (file: string): boolean => {
  const magics = new Set([0xfeedface, 0xfeedfacf, 0xcefaedfe, 0xcffaedfe, 0xcafebabe, 0xbebafeca]);
  const head = Buffer.alloc(4);
  const fd = openSync(file, "r");
  readSync(fd, head, 0, 4, 0);
  closeSync(fd);
  return magics.has(head.readUInt32BE(0));
};

// macOS holds an update, and every privacy grant, to what the app that has it says of its next one, so each build names all of Sidecar's teams.
const requirementsOf = (who: Signer): string | undefined =>
  isTrusted(who) ? `=designated => ${Desktop.signature.requirement}` : undefined;

// macOS refuses what is missing here without a question, for the app and for the agents that ask in its name.
const MAY_ASK = [
  "com.apple.security.automation.apple-events",
  "com.apple.security.cs.allow-jit",
  "com.apple.security.device.audio-input",
  "com.apple.security.device.bluetooth",
  "com.apple.security.device.camera",
  "com.apple.security.device.print",
  "com.apple.security.device.usb",
  "com.apple.security.personal-information.addressbook",
  "com.apple.security.personal-information.calendars",
  "com.apple.security.personal-information.location",
  "com.apple.security.personal-information.photos-library",
];

// The server's Node skips library validation, because a checkout's native modules carry ad hoc signatures it would refuse.
const sign = async (app: string, who: Signer): Promise<void> => {
  const node = Desktop.launcher.node(app);
  const timestamp = who.kind === "ad-hoc" ? "none" : undefined;
  const requirements = requirementsOf(who);
  const askers = [app, Desktop.launcher.in(app)];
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
        : {
            entitlements: askers.includes(file) ? MAY_ASK : undefined,
            requirements: file === app ? requirements : undefined,
            timestamp,
          },
    platform: "darwin",
    preAutoEntitlements: false,
  });
  console.info(`signed ${app} as ${who.kind} with the hardened runtime`);
};

const profileArgs = (): string[] => ["--keychain-profile", Env.build.notaryProfile];

const canNotarize = (): boolean =>
  spawnSync("xcrun", ["notarytool", "history", ...profileArgs()], { stdio: "ignore" }).status === 0;

/** Asks once in the terminal for the login Apple notarizes with, and keeps it in the keychain. */
const signInToNotarize = ({ team }: Signer): void => {
  if (canNotarize()) return;
  const store = ["notarytool", "store-credentials", Env.build.notaryProfile, "--team-id", team];
  if (spawnSync("xcrun", store, { stdio: "inherit" }).status !== 0 || !canNotarize())
    throw new Error("Apple's notary service has no login on this Mac, and a Developer ID app needs its stamp to open");
};

export interface NotarizeOptions {
  image: string;
  app: string;
  who: Signer;
}

// Apple's yes to the image covers the app in it, so both carry the stamp, the app for the update that is zipped from it.
const notarize = ({ image, app, who }: NotarizeOptions): void => {
  if (who.kind !== "developer-id") return console.info("not notarized, because Apple notarizes only Developer ID");
  if (!canNotarize())
    return console.info(`not notarized, because the keychain holds no notarytool profile ${Env.build.notaryProfile}`);
  execFileSync("codesign", ["--sign", who.hash, "--timestamp", image], { stdio: "inherit" });
  const submit = ["notarytool", "submit", image, ...profileArgs(), "--wait", "--output-format", "json"];
  const { stdout, stderr } = spawnSync("xcrun", submit, { encoding: "utf8" });
  const done = Json.parse(z.object({ id: z.string(), status: z.string() }), stdout);
  if (!done) throw new Error(`notarytool did not answer: ${stderr || stdout}`);
  if (done.status !== "Accepted") {
    const log = spawnSync("xcrun", ["notarytool", "log", done.id, ...profileArgs()], { encoding: "utf8" }).stdout;
    throw new Error(`notarization ${done.status}: ${log}`);
  }
  for (const stamped of [image, app]) execFileSync("xcrun", ["stapler", "staple", stamped], { stdio: "inherit" });
};

export const Signing = { identity, identityOf, newcomer, notarize, sign, signInToNotarize };
