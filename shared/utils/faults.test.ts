import assert from "node:assert/strict";
import { test } from "node:test";
import { Faults } from "./faults.ts";

const cause = (entry: Record<string, unknown>, words = "API Error: x"): string => Faults.faultOf(entry, words).cause;

test("a connection error is a server_error row or a connection_failed one, and nothing else", () => {
  assert.equal(cause({ error: "server_error" }), "connection");
  assert.equal(cause({ error: "server_error", apiError: "computer_slept" }), "connection");
  assert.equal(cause({ error: "unknown", apiError: "connection_failed" }), "connection");
  assert.equal(cause({ error: "unknown" }), "other");
});

test("the causes that Continue cannot help each get their own", () => {
  assert.equal(cause({ error: "authentication_failed" }), "login");
  assert.equal(cause({ error: "rate_limit" }), "limit");
  assert.equal(cause({ error: "billing_error" }), "credit");
  assert.equal(cause({ error: "model_not_found" }), "model");
  assert.equal(cause({ error: "invalid_request" }, "Prompt is too long"), "toolong");
  assert.equal(cause({ error: "invalid_request" }, "API Error: Output blocked by content filtering policy"), "filter");
});

test("the short words are the first sentence without the API Error prefix", () => {
  assert.equal(
    Faults.shortOf("API Error: Your computer went to sleep mid-response. The response above may be incomplete."),
    "Your computer went to sleep mid-response",
  );
  assert.equal(
    Faults.shortOf("API Error: Can't reach the API server — check your internet or DNS (ENOTFOUND)"),
    "Can't reach the API server — check your internet or DNS (ENOTFOUND)",
  );
});
