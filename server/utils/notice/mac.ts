import { existsSync } from "node:fs";
import { Command } from "../../../lib/command.ts";
import { Desktop } from "../../../lib/desktop.ts";
import { isLiveRoot } from "../../../lib/sidecar/paths.ts";
import type { MacLine, MacNotice } from "../../../shared/types/notice.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { Portraits } from "../look/portrait.ts";
import { KeptNotices } from "./kept.ts";
import { NoticeWays } from "./way.ts";
import type { Told } from "./words.ts";

type Show = (line: MacLine) => void;

const SHOWS_MS = 60_000;

const shells = new Set<Show>();

// It ends by its own kill once the Mac has the notification, so how it ended says nothing, and it logs a failure itself.
const viaApp = (line: MacLine): void => {
  const program = Desktop.program(Desktop.app());
  if (!existsSync(program)) return console.warn("[notice] not shown, because Sidecar's app is not installed");
  void Command.ask([program, Desktop.noticeFlag, JSON.stringify(line)], { timeoutMs: SHOWS_MS });
};

const join = (show: Show): (() => void) => {
  shells.add(show);
  return () => void shells.delete(show);
};

const isAppOpen = (): boolean => !!shells.size;

// Always the app, running or not, since macOS names whoever shows a notification and opens that on a click.
const send = (line: MacLine): void => {
  if (!isLiveRoot()) {
    const { body, subtitle, title } = line.show ?? {};
    return console.info(`[notice] not shown, from a test server: ${[title, subtitle, body].join(": ")}`);
  }
  if (!isAppOpen()) return viaApp(line);
  for (const shell of shells) shell(line);
};

// Finished work gets a pile of its own, because on its agent's pile it would cover the question that still waits there.
const pileOf = ({ aim, speaker: { key } }: Told): string =>
  aim.kind === "chat" || aim.kind === "ticket" ? `${key}:done` : key;

const pictureOf = async ({ speaker: { face, role } }: Told): Promise<MacNotice["face"]> => {
  const { dark, light } = await Portraits.of({ face, ...(role ? { role } : {}) });
  return { dark: dark.toString("base64"), light: light.toString("base64") };
};

const show = async (told: Told): Promise<void> => {
  if (NoticeWays.now() === "off") return;
  const { aim, asker, body, choices, id, place, speaker, takesWords, title, where = speaker.where } = told;
  const face = await pictureOf(told);
  const kept = { aim, asker, choices, isOver: false, takesWords, ...(place ? { place } : {}) };
  const replaced = KeptNotices.replacedBy(id, kept);
  KeptNotices.end(replaced);
  KeptNotices.put(id, kept);
  send({
    clear: replaced,
    show: {
      id,
      title: Faces.named(title),
      subtitle: [speaker.name, where].filter(Boolean).join(" · "),
      body: Faces.named(body),
      pile: pileOf(told),
      face,
      answers: choices.map(({ label }) => label),
      takesWords,
    },
  });
};

/** Takes what has its answer, or no longer needs one, out of Notification Center. */
const clearOver = async (): Promise<void> => {
  const over = await KeptNotices.over();
  if (!over.length) return;
  KeptNotices.end(over);
  send({ clear: over });
};

const open = async (path: string): Promise<void> => void (await Command.run(["open", path]));

export const Mac = { clearOver, isAppOpen, join, open, show };
