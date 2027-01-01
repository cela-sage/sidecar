import { basename, join } from "node:path";
import { difference, uniq } from "es-toolkit";
import z from "zod";
import { Env } from "../../../../lib/env.ts";
import { FolderTrust } from "../../../../lib/project/trust.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import { realOf, Sidecar } from "../../../../lib/sidecar/paths.ts";
import { errorText } from "../../../../lib/text.ts";
import type { AskSeedOf } from "../../../../shared/types/asks.ts";
import { AskWords } from "../../../../shared/utils/ask-words.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Notices } from "../../../../shared/utils/notice.ts";
import { mintId } from "../../../../shared/utils/text.ts";
import { Documents, type Kept } from "../../../db/documents.ts";
import * as Events from "../../../db/events.ts";
import { Asks } from "../../asks/store.ts";
import { EventSweep } from "../../event/sweep.ts";
import { Watched } from "../../file/watch.ts";
import { Projects } from "../index.ts";

const KIND = "untrusted";
const Held = z.object({ id: z.string() });

type Held = z.infer<typeof Held>;

const probes = (): string => join(Sidecar.home(), "probes");

const held = (): Kept<Held>[] => Documents.all(KIND, Held);

const changed = (): void => Events.publish({ topic: "trust.changed", key: "", data: {} });

const ask = (path: string): void => Documents.put({ kind: KIND, key: path, value: { id: mintId(8) } satisfies Held });

const seedOf = ({ at, key: path, value }: Kept<Held>): AskSeedOf<"trust"> => {
  const holder = Projects.list().find(({ folders }) => folders.includes(path));
  const name = basename(path);
  return {
    id: Notices.trustId(value.id),
    kind: "trust",
    source: path,
    what: AskWords.trust(name),
    detail: { path, name, ...filled({ project: holder && { key: holder.key, name: holder.name } }) },
    at: new Date(at).toISOString(),
  };
};

const asked = (): AskSeedOf<"trust">[] => held().map(seedOf);

// Sidecar's folder for checks belongs to no project, so it is asked about only once a check was refused there.
const look = async (): Promise<void> => {
  if (!FolderTrust.isReadable()) return;
  const was = held().map(({ key }) => key);
  const folders = Projects.list().flatMap((one) => one.folders);
  const shut = await FolderTrust.shutOf(uniq([...folders, ...was.filter((path) => path === probes())]));
  const [fresh, over] = [difference(shut, was), difference(was, shut)];
  for (const path of fresh) ask(path);
  for (const path of over) Documents.drop(KIND, path);
  if (fresh.length || over.length) changed();
};

const sweep = EventSweep.of({
  topics: ["projects.changed"],
  run: look,
  failure: "[trust] could not look for folders Claude Code does not trust",
  apartMs: Env.asks.apartMs,
  isAnyRoot: true,
});

// Claude Code writes this file all day, so a write counts only while a folder waits.
const onWritten = (): void => {
  if (held().length) sweep.soon();
};

const start = (): (() => void) => {
  const stops = [sweep.start(), Watched.toward(FolderTrust.file(), onWritten)];
  return () => {
    for (const stop of stops) stop();
  };
};

const isSettled = (path: string): boolean => {
  const waiting = Documents.get({ kind: KIND, key: path, schema: Held });
  const was = waiting && Asks.get(Notices.trustId(waiting.id));
  return !waiting || (!!was && was.state !== "open");
};

/** A start that had to leave a folder out asks for it again, also after Not now. */
const missed = (paths: string[]): void => {
  const known = [probes(), ...Projects.list().flatMap(({ folders }) => folders)];
  const again = paths.filter((path) => known.includes(path) && isSettled(path));
  for (const path of again) ask(path);
  if (again.length) changed();
};

const give = async (path: string): Promise<void> => {
  await FolderTrust.give(realOf(path)).catch((error: unknown) => {
    console.error(`[trust] could not trust ${path}`, error);
    throw new Refusal(`Claude Code's settings didn't take it: ${errorText(error)}`);
  });
  sweep.soon();
};

export const FolderAsks = { asked, give, missed, probes, start };
