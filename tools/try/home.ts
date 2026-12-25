import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { Command } from "../../lib/command.ts";
import { Env } from "../../lib/env.ts";

const makeKeychain = async (home: string): Promise<void> => {
  const keychain = join(home, "Library", "Keychains", "login.keychain-db");
  await mkdir(join(home, "Library", "Keychains"), { recursive: true });
  const env = Env.inherit({ HOME: home });
  await Command.run(["security", "create-keychain", "-p", "", keychain], { env });
  await Command.run(["security", "set-keychain-settings", keychain], { env });
};

/** A home folder that never had Claude Code. macOS looks for the login keychain in it, and the sign-in for an API key is refused without one. */
const make = async (home: string): Promise<void> => {
  await mkdir(home, { recursive: true });
  if (process.platform === "darwin") await makeKeychain(home);
};

export const BareHome = { make };
