import { appendFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { IsolatedServer } from "../support/server/isolated.ts";

export interface IdleFixture {
  front: string;
  frontSlug: string;
}

interface Size {
  conversations: number;
  online: number;
  working: number;
  workstreams: number;
  pages: number;
  chatRows: number;
  channelPosts: number;
  longChannelPosts: number;
  raises: number;
}

const SLUG = "-tmp-isolated";
const CWD = "/tmp/isolated";
const WORDS =
  "The server keeps one watcher per file so the page reads the change once and nothing else moves until the next event lands";

const keyOf = (n: number): string => (0xc0000000 + n).toString(16);
const sessionOf = (key: string): string => `${key}-0000-4000-8000-000000000000`;
const stampOf = (slug: string, title: string): string =>
  `<!-- artifact\nslug:    ${slug}\ntitle:   ${title}\nkind:    permanent\nupdated: 2026-11-02\nproject: cela\nstate:   running\n-->\n# ${title}\n`;

const paragraph = (seed: number): string =>
  `${WORDS} ${seed}. ${WORDS.split(" ")
    .slice(seed % 10)
    .join(" ")}.\n\nA second paragraph with \`code\` and **bold** so the row is not plain text.`;

const chatRows = (key: string, rows: number): string => {
  const lines: string[] = [];
  const started = Date.now() - rows * 4000;
  const stamp = (n: number): string => new Date(started + n * 4000).toISOString();
  const base = { cwd: CWD, sessionId: sessionOf(key) };
  for (let n = 0; n < rows; n += 4) {
    const ref = `toolu_${key}_${n}`;
    lines.push(
      JSON.stringify({ ...base, type: "user", timestamp: stamp(n), message: { role: "user", content: `Question ${n}` } }),
      JSON.stringify({
        ...base,
        type: "assistant",
        timestamp: stamp(n + 1),
        message: { role: "assistant", content: [{ type: "text", text: paragraph(n) }] },
      }),
      JSON.stringify({
        ...base,
        type: "assistant",
        timestamp: stamp(n + 2),
        message: {
          role: "assistant",
          content: [{ type: "tool_use", id: ref, name: "Bash", input: { command: `pnpm test --filter ${n}` } }],
        },
      }),
      JSON.stringify({
        ...base,
        type: "user",
        timestamp: stamp(n + 3),
        message: { role: "user", content: [{ type: "tool_result", tool_use_id: ref, content: `ok ${n}` }] },
      }),
    );
  }
  return `${lines.join("\n")}\n`;
};

const plant = (server: IsolatedServer, size: Size): IdleFixture => {
  const artifacts = join(server.home, "artifacts");
  const channels = join(server.config, "sidecar", "channels");
  for (const folder of [artifacts, channels]) mkdirSync(folder, { recursive: true });
  const slugs = Array.from({ length: size.workstreams }, (_, n) => `stream-${n}`);
  for (const [n, slug] of slugs.entries()) writeFileSync(join(artifacts, `${slug}.md`), stampOf(slug, `Workstream ${n}`));
  for (let n = 0; n < size.pages; n += 1)
    writeFileSync(join(artifacts, `page-${n}.md`), `<!-- artifact\nslug:    page-${n}\ntitle:   Page ${n}\nupdated: 2026-11-02\n-->\n# Page ${n}\n`);

  const keys = Array.from({ length: size.conversations }, (_, n) => keyOf(n));
  const slugOf = (n: number): string => slugs[n % slugs.length] ?? "";
  for (const [n, key] of keys.entries()) {
    server.add({ key, name: `[Cela] IC ${slugOf(n)} piece ${n}` });
    if (n >= size.online) server.stop(key);
  }
  const front = keys[0] ?? "";
  appendFileSync(
    join(server.config, "projects", SLUG, `${sessionOf(front)}.jsonl`),
    chatRows(front, size.chatRows),
  );
  const working = keys.slice(0, size.working);
  const registry = join(server.config, "sessions");
  for (const file of readdirSync(registry)) {
    const path = join(registry, file);
    const entry = JSON.parse(readFileSync(path, "utf8")) as { sessionId: string };
    if (working.some((key) => sessionOf(key) === entry.sessionId))
      writeFileSync(path, JSON.stringify({ ...entry, status: "busy", updatedAt: Date.now() }));
  }

  const started = Date.UTC(2026, 9, 1);
  for (const [n, slug] of slugs.entries()) {
    const posts = n === 0 ? size.longChannelPosts : size.channelPosts;
    const lines = Array.from({ length: posts }, (_, post) =>
      JSON.stringify({
        kind: "post",
        id: `${n.toString(16).padStart(4, "0")}${post.toString(16).padStart(4, "0")}`,
        at: new Date(started + post * 60_000).toISOString(),
        by: keyOf((n + post * slugs.length) % size.conversations),
        text: paragraph(post),
        mentions: { keys: [], outside: [] },
      }),
    );
    const raises = Array.from({ length: n < size.raises ? 1 : 0 }, () =>
      JSON.stringify({
        kind: "post",
        id: `ffff${n.toString(16).padStart(4, "0")}`,
        at: new Date(started + posts * 60_000).toISOString(),
        by: keyOf(n),
        text: `@boss Should workstream ${n} ship?`,
        mentions: { keys: [], outside: [], boss: true },
      }),
    );
    writeFileSync(join(channels, `${slug}.jsonl`), `${[...lines, ...raises].join("\n")}\n`);
  }

  return { front, frontSlug: slugs[0] ?? "" };
};

export const IdleFixture = { plant };
