import assert from "node:assert/strict";
import { test } from "node:test";
import { ChannelLink } from "./channel-link.ts";

const ORIGIN = "http://sidecar.localhost:4747";

test("a post's link is the app's address with the channel and the post in its hash", () => {
  assert.equal(
    ChannelLink.of({ origin: ORIGIN, post: "3f2a91c0", slug: "sidecar-task-board" }),
    "http://sidecar.localhost:4747/#/channel/sidecar-task-board/3f2a91c0",
  );
  assert.equal(
    ChannelLink.of({ origin: ORIGIN, slug: "channels" }),
    "http://sidecar.localhost:4747/#/channel/channels",
  );
});

test("a link reads back as the channel and the post it names", () => {
  assert.deepEqual(ChannelLink.parse("#/channel/sidecar-task-board/3f2a91c0"), {
    post: "3f2a91c0",
    slug: "sidecar-task-board",
  });
  assert.deepEqual(ChannelLink.parse("#channel/channels"), { slug: "channels" });
});

test("a hash that names no channel, or a post that is not eight hex, reads as nothing", () => {
  assert.equal(ChannelLink.parse(""), undefined);
  assert.equal(ChannelLink.parse("#/c/3f2a91c0"), undefined);
  assert.equal(ChannelLink.parse("#/channel/channels/not-a-post"), undefined);
});
