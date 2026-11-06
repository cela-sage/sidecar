import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

interface Ran {
  code: number;
  out: string;
  err: string;
}

interface Asked {
  path: string;
  body: Record<string, unknown>;
}

type Answer = (asked: Asked, reply: ServerResponse, req: IncomingMessage) => void;

interface Stub {
  address: string;
  asked: Asked[];
}

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const HOME = mkdtempSync(join(tmpdir(), "sidecar-cli-"));
const IMPORTS = join(HOME, "server-imports");
const SESSION = "c0ffee01-0000-4000-8000-000000000000";
const clean = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(CLAUDE|SIDECAR|NITRO|NOTES_)/.test(name)));

after(() => rmSync(HOME, { recursive: true, force: true }));

const json = (reply: ServerResponse, status: number, body: object): void => {
  reply.writeHead(status, { "content-type": "application/json" });
  reply.end(JSON.stringify(body));
};

const POST = { kind: "post", id: "abcd1234", at: "2026-11-04T10:00:00.000Z", by: "c0ffee01", text: "hi", reach: { notified: ["c0ffee02"], missed: [], repeated: [], asleep: [], outside: [] } };
const TAKEN = { slug: "a-task", title: "A task", archived: false, members: [], removed: [], lines: [POST], reactions: [] };
const NAMES = { c0ffee02: "Mara" };

const FILE = { path: "/tmp/a-task.md", slug: "a-task", title: "A task", task: { state: "blocked", project: "cela" } };

const REPLIES: Record<string, object> = {
  "/api/cli/lane/escalate": { file: FILE, n: "1", decisions: [], raised: "page" },
  "/api/cli/lane/show": { file: FILE, entries: [], asks: [] },
  "/api/cli/channel/post": { slug: "a-task", post: POST, names: NAMES },
  "/api/cli/channel/react": { slug: "a-task", changed: true, names: NAMES },
  "/api/cli/channel/read": { taken: TAKEN, names: NAMES },
};

const withStub = async (answer: Answer, run: (stub: Stub) => Promise<void>): Promise<void> => {
  const asked: Asked[] = [];
  const server = createServer((req, reply) => {
    let raw = "";
    req.on("data", (chunk) => (raw += String(chunk)));
    req.on("end", () => {
      const one = { path: req.url ?? "", body: raw ? (JSON.parse(raw) as Record<string, unknown>) : {} };
      asked.push(one);
      answer(one, reply, req);
    });
  });
  await new Promise<void>((ready) => server.listen(0, "localhost", ready));
  const { port } = server.address() as AddressInfo;
  await run({ address: `http://localhost:${port}`, asked }).finally(() => {
    server.closeAllConnections();
    server.close();
  });
};

const sidecar = (address: string, args: string[], env: Record<string, string> = {}): Promise<Ran> =>
  new Promise((done) => {
    execFile(
      join(ROOT, "bin", "sidecar"),
      ["task", "a-task", ...args],
      { env: { ...clean, SIDECAR_URL: address, CLAUDE_CONFIG_DIR: HOME, NODE_NO_WARNINGS: "1", ...env } },
      (error, out, err) => done({ code: error ? Number(error.code) : 0, out, err }),
    );
  });

test("bin/channel.ts, bin/lane.ts and every verb of sidecar task load nothing from server/", async () => {
  rmSync(IMPORTS, { force: true });
  const env = {
    NODE_OPTIONS: `--import ${join(ROOT, "tools", "render-check", "support", "server", "imports.ts")}`,
    SIDECAR_SERVER_IMPORTS: IMPORTS,
    SIDECAR_WAIT_MS: "1",
  };
  await withStub(
    ({ path }, reply) => json(reply, 200, REPLIES[path] ?? {}),
    async ({ address }) => {
      const verbs = [
        ["post", "hi"],
        ["react", "abcd1234", ":eyes:"],
        ["channel"],
        ["invite", "@mara"],
        ["uninvite", "@mara"],
        [],
        ["state", "running"],
        ["assign", "cela"],
        ["rename", "A title"],
        ["describe", "A line"],
        ["kind", "permanent"],
        ["escalate", "Which?"],
        ["hire", "a tester"],
        ["judge", "The first"],
        ["decide", "1"],
        ["done"],
      ];
      for (const args of verbs) await sidecar(address, args, env);
    },
  );
  const loaded = existsSync(IMPORTS) ? readFileSync(IMPORTS, "utf8") : "";
  assert.equal(loaded, "", `the CLI loaded server code:\n${loaded}`);
});

test("post, react and channel ask the server under the session and print what they print today", async () => {
  await withStub(
    ({ path }, reply) => json(reply, 200, REPLIES[path] ?? {}),
    async ({ address, asked }) => {
      const env = { CLAUDE_CODE_SESSION_ID: SESSION };
      const posted = await sidecar(address, ["post", "hi", "--thread", "abcd1234"], env);
      const reacted = await sidecar(address, ["react", "abcd1234", ":eyes:"], env);
      const read = await sidecar(address, ["channel", "--json"], env);
      assert.equal(posted.out, "posted abcd1234 in #a-task, notified Mara\n");
      assert.equal(reacted.out, "reacted 👀 :eyes: to abcd1234 in #a-task\n");
      assert.deepEqual(JSON.parse(read.out), TAKEN);
      assert.deepEqual(asked[0], {
        path: "/api/cli/channel/post",
        body: { given: "a-task", session: SESSION, text: "hi", thread: "abcd1234" },
      });
      assert.ok(asked.every(({ body }) => body.session === SESSION));
    },
  );
});

test("The user's own terminal sends an empty session, which is a field the server demands", async () => {
  await withStub(
    ({ path }, reply) => json(reply, 200, REPLIES[path] ?? {}),
    async ({ address, asked }) => {
      await sidecar(address, ["post", "hi"]);
      assert.equal(asked[0]?.body.session, "");
    },
  );
});

test("an option among several keeps its commas, one-word options split, and one value with a comma and a space is refused", async () => {
  await withStub(
    ({ path }, reply) => json(reply, 200, REPLIES[path] ?? {}),
    async ({ address, asked }) => {
      const optionsOf = async (...given: string[]): Promise<unknown> => {
        await sidecar(address, ["escalate", "Which theme?", ...given.flatMap((one) => ["--options", one])]);
        return asked.at(-1)?.body.options;
      };
      assert.deepEqual(await optionsOf("Keep the light theme, unreadable in light", "Drop it"), ["Keep the light theme, unreadable in light", "Drop it"]);
      assert.deepEqual(await optionsOf("Sonnet,Opus,Haiku"), ["Sonnet", "Opus", "Haiku"]);
      const before = asked.length;
      for (const given of ["Ship it, Hold it, Drop it", "Sonnet, Opus"]) {
        const { code, err } = await sidecar(address, ["escalate", "Which one?", "--options", given]);
        assert.equal(code, 2);
        assert.match(err, /one --options per option/);
      }
      assert.equal(asked.length, before);
    },
  );
});

test("a page from an older build is no answer, so it waits and never calls the page's route", async () => {
  await withStub(
    (_, reply) => {
      reply.writeHead(200, { "content-type": "text/html" });
      reply.end("<!DOCTYPE html><title>Sidecar</title>");
    },
    async ({ address, asked }) => {
      const { code, out, err } = await sidecar(address, ["post", "hi"], { SIDECAR_WAIT_MS: "800" });
      assert.equal(code, 1);
      assert.equal(out, "");
      assert.match(err, /runs an older build/);
      assert.ok(asked.length > 1, "it asked again");
      assert.ok(asked.every(({ path }) => path === "/api/cli/channel/post"), JSON.stringify(asked));
    },
  );
});

test("each ask opens its own connection, so an older build going away between two asks is no post that may have landed", async () => {
  const sockets = new Set<unknown>();
  await withStub(
    ({ path }, reply, req) => {
      if (sockets.has(req.socket)) return void req.socket.destroy();
      sockets.add(req.socket);
      if (sockets.size > 1) return json(reply, 200, REPLIES[path] ?? {});
      reply.writeHead(200, { "content-type": "text/html" });
      reply.end("<!DOCTYPE html><title>Sidecar</title>");
    },
    async ({ address }) => {
      const { code, out, err } = await sidecar(address, ["post", "hi"]);
      assert.equal(code, 0, err);
      assert.equal(out, "posted abcd1234 in #a-task, notified Mara\n");
    },
  );
});

test("with nothing listening it waits, then says so and exits 1", async () => {
  const { port } = await new Promise<AddressInfo>((done) => {
    const probe = createServer();
    probe.listen(0, "localhost", () => {
      const address = probe.address() as AddressInfo;
      probe.close(() => done(address));
    });
  });
  const began = Date.now();
  const { code, out, err } = await sidecar(`http://localhost:${port}`, ["channel"], { SIDECAR_WAIT_MS: "800" });
  assert.equal(code, 1);
  assert.equal(out, "");
  assert.match(err, /did not answer at http:\/\/localhost:\d+ for 0\.8 s, so nothing happened/);
  assert.ok(Date.now() - began >= 800);
});

test("a refusal prints the server's words and its exit code", async () => {
  await withStub(
    (_, reply) => json(reply, 409, { error: true, statusCode: 409, message: "you are not in #a-task, so you cannot post there", data: { code: 2 } }),
    async ({ address, asked }) => {
      const { code, err } = await sidecar(address, ["post", "hi"]);
      assert.equal(code, 2);
      assert.equal(err, "you are not in #a-task, so you cannot post there\n");
      assert.equal(asked.length, 1);
    },
  );
});

test("a post dropped after it reached the server is not sent twice, and a read is asked again", async () => {
  const dropFirst = (): Answer => {
    let dropped = false;
    return ({ path }, reply, req) => {
      if (dropped) return json(reply, 200, REPLIES[path] ?? {});
      dropped = true;
      req.socket.destroy();
    };
  };
  await withStub(dropFirst(), async ({ address, asked }) => {
    const { code, err } = await sidecar(address, ["post", "hi"]);
    assert.equal(code, 1);
    assert.match(err, /it may have landed/);
    assert.equal(asked.length, 1);
  });
  await withStub(dropFirst(), async ({ address, asked }) => {
    const { code, out } = await sidecar(address, ["channel", "--json"]);
    assert.equal(code, 0);
    assert.deepEqual(JSON.parse(out), TAKEN);
    assert.equal(asked.length, 2);
  });
});
