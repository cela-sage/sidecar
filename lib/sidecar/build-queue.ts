import z from "zod";
import { mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { userInfo } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { readTextSafe } from "../file.ts";
import { Json } from "../json.ts";
import { Lock } from "../server/lock.ts";
import { Env } from "../env.ts";
import { Processes } from "../processes.ts";

export interface SlotOptions<T> {
  who: string;
  root: string;
  first?: boolean;
  run: () => Promise<T>;
}

const Ticket = z.object({
  pid: z.number(),
  who: z.string(),
  root: z.string(),
  first: z.boolean(),
  asked: z.number(),
  running: z.boolean(),
});
type Ticket = z.infer<typeof Ticket>;

interface Turn {
  place: number;
  running: Ticket[];
}

// Read from the passwd entry, since a throwaway runs with its own CLAUDE_CONFIG_DIR and still shares this Mac's memory.
const DIR = join(userInfo().homedir, ".claude", "sidecar", "build-queue");
const MUTEX = join(DIR, "turns");

const fileOf = (pid: number): string => join(DIR, `${pid}.json`);

const write = (ticket: Ticket): void => {
  const temporary = `${fileOf(ticket.pid)}.tmp`;
  writeFileSync(temporary, JSON.stringify(ticket));
  renameSync(temporary, fileOf(ticket.pid));
};

const live = (): Ticket[] => {
  const tickets = readdirSync(DIR)
    .filter((name) => name.endsWith(".json"))
    .flatMap((name) => Json.parse(Ticket, readTextSafe(join(DIR, name))) ?? []);
  for (const dead of tickets.filter(({ pid }) => !Processes.isAlive(pid))) rmSync(fileOf(dead.pid), { force: true });
  return tickets.filter(({ pid }) => Processes.isAlive(pid));
};

const ahead = (one: Ticket, other: Ticket): number =>
  Number(other.first) - Number(one.first) || one.asked - other.asked || one.pid - other.pid;

const turn = (me: Ticket): Promise<Turn> =>
  Lock.around({
    file: MUTEX,
    waited: () => undefined,
    run: async () => {
      const tickets = live();
      if (!tickets.some(({ pid }) => pid === me.pid)) {
        write(me);
        tickets.push(me);
      }
      const running = tickets.filter((ticket) => ticket.running);
      const place = tickets
        .filter((ticket) => !ticket.running)
        .sort(ahead)
        .findIndex(({ pid }) => pid === me.pid);
      if (place >= Env.build.slots - running.length) return { place: place + 1, running };
      write({ ...me, running: true });
      return { place: 0, running };
    },
  });

const describe = ({ who, root, pid }: Ticket): string => `${who} in ${root}, pid ${pid}`;

const slot = async <T>({ who, root, first = false, run }: SlotOptions<T>): Promise<T> => {
  mkdirSync(DIR, { recursive: true });
  const me: Ticket = { pid: process.pid, who, root, first, asked: Date.now(), running: false };
  write(me);
  try {
    let shown = 0;
    for (;;) {
      const { place, running } = await turn(me);
      if (!place) break;
      if (place !== shown)
        console.info(
          `waiting for a build slot, number ${place} in the queue${running.length ? ` while ${running.map(describe).join(" and ")} run` : ""}`,
        );
      shown = place;
      await sleep(1000);
    }
    if (shown) console.info(`waited ${Math.round((Date.now() - me.asked) / 1000)} s for a build slot`);
    return await run();
  } finally {
    rmSync(fileOf(me.pid), { force: true });
  }
};

export const BuildQueue = { slot };
