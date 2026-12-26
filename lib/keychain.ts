import { Command } from "./command.ts";

/** The key Chrome locks its cookies with. The program that reads it is called Sidecar, since macOS names it when it asks the user. */
const chromeKey = async (program: string): Promise<string> => (await Command.run([program])).stdout.trim();

export const Keychain = { chromeKey };
