import assert from "node:assert/strict";
import { test } from "node:test";
import type { ArtifactMeta } from "../../shared/types/artifact.ts";
import type { Channel, ChannelMember, ChannelPost } from "../../shared/types/channel.ts";
import type { LiveSession } from "../../shared/types/session.ts";
import type { Role } from "../../shared/types/task.ts";
import { ChannelArtifacts } from "./channel-artifacts.ts";
import { ChannelCast } from "./channel-cast.ts";

const at = (minute: number): string => `2026-10-31T10:${String(minute).padStart(2, "0")}:00.000Z`;

const member = (key: string, name: string, role: Role, presence: "online" | "offline" = "online"): ChannelMember => ({
  key,
  role,
  title: `[Cela] ${role} board-labels ${name.toLowerCase()} rows`,
  presence,
  agent: { name, icon: 3 },
  joined: at(0),
});

const session = (key: string, artifacts: string[], presence: "online" | "offline" = "online"): LiveSession => ({
  id: key,
  key,
  name: `[Cela] IC board-labels ${key} rows`,
  cwd: "/tmp",
  presence,
  artifacts,
});

const meta = (slug: string, kind: ArtifactMeta["kind"], minute: number): ArtifactMeta => ({
  slug,
  title: slug,
  path: `/tmp/${slug}.html`,
  format: "html",
  kind,
  updated: at(minute),
});

const post = (id: string, text: string): ChannelPost => ({
  kind: "post",
  id,
  at: at(1),
  by: "aaaaaaa1",
  text,
  reach: { notified: [], missed: [], repeated: [], asleep: [], outside: [] },
});

const channel: Channel = {
  slug: "board-labels",
  title: "Board labels",
  archived: false,
  raised: [],
  members: [
    member("aaaaaaa1", "Ivo", "SL"),
    member("aaaaaaa2", "Juno", "IC", "offline"),
    member("aaaaaaa3", "Pip", "IC"),
  ],
  removed: [
    { key: "aaaaaaa4", role: "IC", title: "[Cela] IC board-labels tess rows", agent: { name: "Tess", icon: 5 } },
  ],
  lines: [post("p1", "The first is up\n\n/tmp/first.html"), post("p2", "A second page is coming")],
  threads: { p1: [post("p3", "A reply naming the plan\n\nscope")] },
  dms: [],
};

const sessions = [
  session("aaaaaaa1", ["first", "second", "notes"]),
  session("aaaaaaa2", ["scope", "elsewhere"], "offline"),
  session("aaaaaaa3", []),
  session("aaaaaaa4", ["gone"]),
];
const catalogue = [
  meta("first", "page", 5),
  meta("second", "page", 9),
  meta("scope", "plan", 7),
  meta("notes", "document", 8),
  meta("elsewhere", "web", 3),
  meta("gone", "page", 2),
];
const built = ChannelArtifacts.of({ cast: ChannelCast.castOf(channel, sessions), catalogue, channel, sessions });

test("a member's section lists its pages and plans, newest first, and leaves its documents and web entries out", () => {
  assert.deepEqual(
    built.sections.map(({ speaker, rows }) => [speaker.key, rows.map((one) => one.meta.slug)]),
    [
      ["aaaaaaa1", ["second", "first"]],
      ["aaaaaaa2", ["scope"]],
    ],
  );
});

test("an offline member still lists what it built", () => {
  const offline = built.sections.find((one) => one.speaker.key === "aaaaaaa2");
  assert.equal(offline?.speaker.presence, "offline");
  assert.deepEqual(
    offline?.rows.map((one) => [one.meta.slug, one.kind]),
    [["scope", "Plan"]],
  );
});

test("a removed member has no section, and a member who built nothing has none either", () => {
  assert.equal(
    built.sections.some((one) => ["aaaaaaa3", "aaaaaaa4"].includes(one.speaker.key)),
    false,
  );
});

test("a page is posted when a post, a reply included, names its path or its slug on a line of its own, and the row says which", () => {
  assert.deepEqual(
    built.sections.flatMap((one) => one.rows.map((row) => [row.meta.slug, row.post])),
    [
      ["second", undefined],
      ["first", "p1"],
      ["scope", "p3"],
    ],
  );
});

test("a page named twice points at the newest post", () => {
  const again = {
    ...channel,
    lines: [...channel.lines, { ...post("p4", "The first once more\n\n/tmp/first.html"), at: at(9) }],
  };
  const later = ChannelArtifacts.of({ cast: ChannelCast.castOf(again, sessions), catalogue, channel: again, sessions });
  assert.equal(later.sections[0]?.rows.find((row) => row.meta.slug === "first")?.post, "p4");
});

test("the counts are what was built and how much of it was posted", () => {
  assert.deepEqual([built.total, built.posted], [3, 2]);
});
