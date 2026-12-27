import { Refusal } from "../../../lib/refusal.ts";
import { mintId } from "../../../shared/utils/text.ts";

interface Pass {
  id: string;
  usedAt: number;
  running: number;
}

const HOLDS_MS = 60_000;

let pass: Pass | undefined;

const isOpen = (): boolean => !!pass && (pass.running > 0 || Date.now() - pass.usedAt < HOLDS_MS);

const give = (): string => {
  pass = { id: mintId(32), running: 0, usedAt: Date.now() };
  return pass.id;
};

const using = async <T>(id: string, step: () => Promise<T>): Promise<T> => {
  const held = pass;
  if (held?.id !== id || !isOpen())
    throw new Refusal("Your Touch ID was too long ago, so run `sidecar uninstall` again", 2);
  held.running += 1;
  return step().finally(() => {
    held.running -= 1;
    held.usedAt = Date.now();
  });
};

export const UninstallPass = { give, isOpen, using };
