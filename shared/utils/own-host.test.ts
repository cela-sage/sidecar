import assert from "node:assert/strict";
import { test } from "node:test";
import { OwnHost } from "./own-host.ts";

const host = "sidecar.localhost:4747";

test("the sidecar's own hosts on its own port are allowed, on any of its hosts", () => {
  const own = [
    "http://sidecar.localhost:4747",
    "http://localhost:4747",
    "http://stream-ab12cd34.sidecar.localhost:4747",
    "http://stream-ab12cd34.localhost:4747",
  ];
  for (const origin of own) {
    assert.equal(OwnHost.allows({ host, origin }), true, origin);
    assert.equal(OwnHost.allows({ host: "stream-ab12cd34.sidecar.localhost:4747", origin }), true, origin);
  }
});

test("a look-alike, another port, another scheme and an opaque origin are refused", () => {
  const foreign = [
    "http://stream-1.evil.example",
    "http://stream-1.evil.example:4747",
    "http://evil.example:4747",
    "http://sidecar.localhost.evil.example:4747",
    "http://stream-1.sidecar.localhost.evil.example:4747",
    "http://evilsidecar.localhost:4747",
    "http://evil.localhost:4747",
    "http://a.stream-1.sidecar.localhost:4747",
    "http://www.reddit.com.https.sidecar.localhost:4747",
    "http://sidecar.localhost.:4747",
    "http://sidecar.localhost",
    "http://sidecar.localhost:9999",
    "http://localhost:3000",
    "http://127.0.0.1:4747",
    "https://sidecar.localhost:4747",
    "http://sidecar.localhost:4747/",
    "chrome-extension://abcdef",
    "null",
  ];
  for (const origin of foreign) assert.equal(OwnHost.allows({ host, origin }), false, origin);
});

test("no Origin is allowed unless a browser says the request is from another site", () => {
  assert.equal(OwnHost.allows({ host }), true);
  assert.equal(OwnHost.allows({ host, site: "none" }), true);
  assert.equal(OwnHost.allows({ host, site: "same-origin" }), true);
  assert.equal(OwnHost.allows({ host, site: "same-site" }), false);
  assert.equal(OwnHost.allows({ host, site: "cross-site" }), false);
});

test("only the page's own Origin counts as the page, and no Origin never does", () => {
  assert.equal(OwnHost.isPage({ host, origin: "http://sidecar.localhost:4747" }), true);
  assert.equal(OwnHost.isPage({ host }), false);
  assert.equal(OwnHost.isPage({ host, origin: "https://evil.example" }), false);
  assert.equal(OwnHost.isPage({ host, origin: "null" }), false);
});

test("a name rebound to this machine is not one of the sidecar's hosts", () => {
  for (const own of [host, "localhost:4747", "stream-ab12cd34.sidecar.localhost:4747", "127.0.0.1:4747", "[::1]:4747"])
    assert.equal(OwnHost.isHost(own), true, own);
  for (const other of ["evil.example:4747", "stream-1.evil.example:4747", "sidecar.localhost.evil.example:4747", ""])
    assert.equal(OwnHost.isHost(other), false, other);
});
