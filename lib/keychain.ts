import { Command } from "./command.ts";

export interface KeychainItem {
  account: string;
  service: string;
}

/** The password another app keeps for itself, which macOS asks the user about first and refuses when they say no. */
const passwordOf = async ({ account, service }: KeychainItem): Promise<string> =>
  (await Command.run(["security", "find-generic-password", "-wa", account, "-s", service])).stdout.trim();

export const Keychain = { passwordOf };
