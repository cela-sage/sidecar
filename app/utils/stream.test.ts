import assert from "node:assert/strict";
import { test } from "node:test";
import { Stream } from "./stream.ts";

test("a stream takes a host name of its own under the app's own, and any other host keeps its path", () => {
  const here = { protocol: "http:", hostname: "sidecar.localhost", port: "4747" };
  assert.equal(
    Stream.urlOf("/api/events/stream?since=3", here, "ab12cd34"),
    "http://stream-ab12cd34.sidecar.localhost:4747/api/events/stream?since=3",
  );
  assert.equal(
    Stream.urlOf("/api/follow/stream", { ...here, hostname: "localhost", port: "" }, "ab12cd34"),
    "http://stream-ab12cd34.localhost/api/follow/stream",
  );
  assert.equal(Stream.urlOf("/api/follow/stream", { ...here, hostname: "192.168.1.5" }, "ab12cd34"), "/api/follow/stream");
});
