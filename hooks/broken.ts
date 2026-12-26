import type { EngineInterface } from "claude-code";

import { tell } from "./tell.ts";

interface Broken {
  api: string;
  hook: string;
  next: { error: { kind: string; message?: string } };
}

export async function tellBroken($: EngineInterface, { api, hook, next }: Broken): Promise<undefined> {
  const { kind, message } = next.error;
  void tell($, { api, path: "broken", body: { hook, kind, message } }).catch(() => undefined);
  return undefined;
}
