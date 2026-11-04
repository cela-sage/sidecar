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

const meta = (slug: string, kind: ArtifactMeta["kind"]): ArtifactMeta => ({
  slug,
  title: slug,
  path: `/tmp/${slug}.html`,
  format: "html",
  kind,
});

const post = (id: string, by: string, minute: number, text: string): ChannelPost => ({
  kind: "post",
  id,
  at: at(minute),
  by,
  text,
  reach: { notified: [], missed: [], repeated: [], asleep: [], outside: [] },
});

const channel: Channel = {
  slug: "board-labels",
  title: "Board labels",
  archived: false,
  raised: [],
  members: [member("aaaaaaa1", "Ivo", "SL"), member("aaaaaaa2", "Juno", "IC", "offline")],
  removed: [
    { key: "aaaaaaa4", role: "IC", title: "[Cela] IC board-labels tess rows", agent: { name: "Tess", icon: 5 } },
  ],
  lines: [
    post("p1", "aaaaaaa1", 1, "The first is up\n\n/tmp/first.html"),
    post("p2", "aaaaaaa1", 2, "A second page is coming"),
    post("p4", "aaaaaaa4", 4, "Done\n\n/tmp/gone.html"),
    post("p5", "aaaaaaa1", 5, "Notes\n\n/tmp/notes.html"),
  ],
  threads: { p1: [post("p3", "aaaaaaa2", 3, "A reply naming the plan\n\nscope")] },
  dms: [],
};

const sessions: LiveSession[] = [];
const catalogue = [
  meta("first", "page"),
  meta("second", "page"),
  meta("scope", "plan"),
  meta("notes", "document"),
  meta("elsewhere", "web"),
  meta("gone", "page"),
];
const posted = ChannelArtifacts.of({ cast: ChannelCast.castOf(channel, sessions), catalogue, channel });

test("only what a post names is listed, in a section per kind with the newest post first, and a page nobody posted is left out", () => {
  assert.deepEqual(
    posted.sections.map(({ title, rows }) => [title, rows.map((one) => [one.meta.slug, one.post])]),
    [
      ["Pages", [["gone", "p4"], ["first", "p1"]]],
      ["Plans", [["scope", "p3"]]],
    ],
  );
  assert.equal(posted.total, 3);
});

test("a row says who posted it and when, a reply included, and a removed member's post stays", () => {
  assert.deepEqual(
    posted.sections.flatMap((one) => one.rows.map((row) => [row.speaker.name, row.speaker.presence, row.at])),
    [
      ["Tess", "removed", at(4)],
      ["Ivo", "online", at(1)],
      ["Juno", "offline", at(3)],
    ],
  );
});

test("a page posted twice is one row, on its newest post", () => {
  const again = { ...channel, lines: [...channel.lines, post("p6", "aaaaaaa2", 9, "First once more\n\n/tmp/first.html")] };
  const later = ChannelArtifacts.of({ cast: ChannelCast.castOf(again, sessions), catalogue, channel: again });
  const rows = later.sections.flatMap((one) => one.rows).filter((one) => one.meta.slug === "first");
  assert.deepEqual(
    rows.map((one) => one.post),
    ["p6"],
  );
});

test("a channel where nothing was posted lists nothing", () => {
  const quiet = { ...channel, lines: [post("p7", "aaaaaaa1", 1, "Nothing to show")], threads: {} };
  assert.deepEqual(ChannelArtifacts.of({ cast: ChannelCast.castOf(quiet, sessions), catalogue, channel: quiet }), {
    sections: [],
    total: 0,
  });
});
