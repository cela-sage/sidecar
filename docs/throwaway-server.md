# A throwaway server

`pnpm try` opens a branch as a second Sidecar beside yours, with its own window, its own data and port 4848. `pnpm try 17` takes
a pull request, `pnpm try <branch>` a branch, both from `origin`, and `pnpm try` alone this checkout as it stands. A fetched one
is built in a git worktree of its own at `~/.claude/sidecar/try`, which is kept, so your checkout stays on its branch and the next one
installs only what differs, and it opens with its own `tools/try`. A commit already built opens again without a build. It starts empty, on the first run, and `--chats` starts it
with the made-up project of `tools/shoot/readme/seed.sh` instead. `--no-claude` starts it as a Mac that never had Claude Code: Install it runs
Anthropic's real installer into the copy's own home folder, and the sign-in is the copy's own too, kept in a keychain in that folder, so your Claude Code and your keychain stay as they are. `--update` starts it with the made-up project and a made-up next
version to update to: it downloads a file as big as a real update from the copy itself in about 15 seconds, then asks for the restart at the foot of the sidebar, and Restart closes the window and
opens it again as that version. macOS replaces nothing there, since the copy is unsigned, so the swap itself shows only between two releases. Every run starts from nothing again, its data and its
`server.log` are in `sidecar-try` in the system's temp folder, and quitting the window stops it.

What Claude writes there is real, such as the reading of your folders and the rules, and uses your login. `--chats` asks Claude nothing.
No agent starts: `SIDECAR_LAUNCH=echo` names the one that would, and `tools/try/agents.ts` keeps a sleeping process in its place, so it shows
as online. Only Chief of Staff answers: `tools/try/chief.ts` takes the messages where its session would and asks Opus for each answer in a
`claude -p`, with its role file, its voice, the project's rules, `sidecar brief` and the talk so far. It reads your folders and runs nothing, so it says so when you ask it
to change something, and a message to any other agent stays unanswered. The window is not signed, so the server takes it for the app because `pnpm try` started both, which
[Who reaches the API](who-reaches-the-api.md) tells. For agents that all answer, check the branch out and run `pnpm server:restart`,
which puts it live on your own data.

The rest of this page is the server alone, by hand, for a copy of your own board.

The live `~/.claude` has one server. A server that starts on it while another one listens on Sidecar's port exits
before any plugin starts a sweep, printing `[server] Sidecar already runs on ~/.claude at
http://sidecar.localhost:4747, so this server exits before it sweeps beside it`, with a pointer to this section. That
check is `server/plugins/server.ts`, which `nuxt.config.ts` lists before the scanned plugins.

A throwaway server tries a ticket without touching your board. It runs `pnpm build`'s `.output-check` with its own
`CLAUDE_CONFIG_DIR`, whose `sidecar/` holds copies of `config.json`, `projects/` and the artifacts it needs,
and it starts from `env -i` so it carries none of the calling conversation's `CLAUDE*` variables. A server whose
config root is not the default `~/.claude` runs no sweep, because a copy of the config still names your repos and
conversations, so it dispatches no todo ticket, starts no QA agent, restarts no conversation and runs no git on a ticket's
worktree, and every timer a plugin sets goes through `sweepEvery` in `lib/sidecar/paths.ts`, as every sweep
that events start goes through `EventSweep`, so a sweep added later skips a copy too. It starts no conversation either, so a Domain Lead, a Chief of Staff or a `sidecar relay --new` each logs
`[launch] <title> not started: a test server starts no conversation`. With `SIDECAR_LAUNCH=echo` the server logs `[launch] echo` with the title, agent, model, effort, folder and first prompt
it would start with as JSON, and hands its caller a made-up key, so a test sees what would start with no agent. The board
assistant and every other headless pass need your login, which lives with the real config, so `CLAUDE_BIN`
points at a wrapper that drops `CLAUDE_CONFIG_DIR` for `-p` runs only. Listing conversations, MCP servers
and plugins stays on the throwaway's own config, and every other call, such as starting, waking or stopping a
conversation, fails. The server passes its own `CLAUDE_CONFIG_DIR` to every call, so even without the wrapper
nothing reaches your conversations.

`SIDECAR_HOLD_WRITES_MS=3000` makes a throwaway server wait that long before it answers any request that is not a
read, which is how a click's speed is tried against a slow server. The live server ignores it.

```sh
T=/tmp/try; mkdir -p $T/claude/sidecar/artifacts
cp ~/.claude/sidecar/config.json $T/claude/sidecar/; cp -R ~/.claude/sidecar/projects $T/claude/sidecar/
cp ~/.claude/sidecar/artifacts/{<team>,<project>-<domain>}.md $T/claude/sidecar/artifacts/
cat > $T/claude-bin <<'EOF'
#!/bin/sh
case "$1" in
  -p) exec env -u CLAUDE_CONFIG_DIR -u CLAUDE_BIN ~/.local/bin/claude "$@" ;;
  agents|--version|mcp|plugin) exec ~/.local/bin/claude "$@" ;;
  *) echo "a throwaway server starts no conversation: claude $1" >&2; exit 1 ;;
esac
EOF
chmod +x $T/claude-bin
env -i HOME="$HOME" USER="$USER" PATH="$PATH" CLAUDE_CONFIG_DIR=$T/claude CLAUDE_BIN=$T/claude-bin NITRO_PORT=4848 SIDECAR_ROOT="$PWD" node .output-check/server/index.mjs
env CLAUDE_CODE_SESSION_ID= SIDECAR_URL=http://localhost:4848 CLAUDE_CONFIG_DIR=$T/claude sidecar task new "<title>"
```

A screenshot that needs a real board, with its tickets, channels and history, takes a copy of `sidecar.db` and the
artifacts. `.backup` copies the database whole while the live server writes to it, which a plain `cp` of the file
without its `-wal` does not. The copy shows the board as it was at the copy and moves nothing on it, because no
sweep runs there.

```sh
sqlite3 ~/.claude/sidecar/sidecar.db ".backup $T/claude/sidecar/sidecar.db"
cp -R ~/.claude/sidecar/artifacts $T/claude/sidecar/
```

`tools/shoot/screen.ts` takes that screenshot, of a page served on this Mac only, in a headless Chrome started at twice
the scale, because a scale emulated over CDP misses a framed page, which runs in its own process and then lays out at half
its frame. That Chrome composites in software, because SwiftShader composites on the CPU and starves a framed page of
frames, which then shoots blank. It saves the shot by the file name `--out` gives into the `shoot` folder of the system
temp dir, never anywhere else. Outside the Electron shell the app finds no bridge, so the page gets one that opens no
windows, and the theme is stored where the app's boot script reads it, so one run per theme compares light and dark at the
same size. Steps run before the shot in the order given: `--click`, `--hover` and `--focus` take a CSS selector, `--press`
a key such as `Mod+Shift+F`, `--type` text and `--wait` milliseconds. `--scroll end` scrolls the scroller under the middle
of the window to its end and shoots once it holds there across two reads a second apart, so the end of a long page in the
reader shows at a normal window size; when no scroller holds at its end within 20 s, it exits 1 and saves nothing.
`--state <area>/<id>` opens a state of the capture run instead of a bare URL.

```sh
node tools/shoot/screen.ts http://localhost:4848/c/<key> --size 1100x1300 --theme dark --out dark.png
node tools/shoot/screen.ts http://localhost:4848/c/<key>/<slug> --size 1512x949 --scroll end --out end.png
node tools/shoot/screen.ts http://localhost:4848 --state frame/project-menu --size 1000x949 --hover '[role="menuitem"]'
```

The capture run, `tools/shoot/run.ts`, shoots every state of the folders `tools/shoot/frame/`, `board/` and `chat/` at
each width and theme, each in a fresh browser context with reduced motion, into a folder outside the checkout with an
`index.md` that names the screen, the state, its steps, the size and the theme. A state is a path and its steps, and a
run of one area or a few states with `--only` replaces only their rows in the index. A shot only reads: any request to
`/api/` that is not a GET, HEAD or OPTIONS, or the search and diagram POSTs, is refused and named in its row, so a step
never writes into the server's copy of the board.

```sh
node tools/shoot/run.ts http://localhost:4848 --out /tmp/shots --area frame --only project-menu --width 1000,1512
```

The README's pictures in `docs/media/` are the `readme` area, taken of the made-up project that `tools/shoot/readme/seed.sh` builds and serves.

```sh
tools/shoot/readme/seed.sh /tmp/fernway 4977
node tools/shoot/run.ts http://localhost:4977 --out /tmp/readme --area readme --seed readme --width 1280 --height 800
```

The drawing under How it works needs no server: `node tools/drawing/how-it-works.ts` writes it again from Ink's faces, colours and font.

The compare, `tools/shoot/compare.ts`, reads two folders the run wrote and lists in `compare.md` each shot whose pixels
differ, by state, width and theme, with the count of changed pixels and the box they fall in, and names a shot that is in
one folder only. A pixel counts as changed when a colour channel moves by more than the tolerance, 24 of 255 by default,
so anti-aliasing stays out while a label that moved one pixel still shows as a thin box. Each shot carries the boxes
where the page drew a clock, an age or the usage meter, measured as it is shot; the compare leaves them out and lists
them beside the shot.

```sh
node tools/shoot/compare.ts /tmp/shots-before /tmp/shots-after --tolerance 24
```

The write set, `tools/shoot/writes.ts`, presses the acts that write, which the capture run refuses: File it, a ticket's setting, a team's Restore, a reaction, Keep and Undo, an icon pick, Roll back, Push, Add a folder and the like, each in `tools/shoot/acts.ts`. It takes no address and no port. Before each press it builds the write seed again with the sweep folder's `seed-write.sh`, a made-up project whose repository and bare remote live in that folder, starts its own server through `serve.sh` on a free port, checks that `servers.sh` lists it on 127.0.0.1 with the stand-in shell, presses, shoots and stops it. Only the writes listed in `acts.ts` pass, every other write is refused and named as in the run, and its `index.md` says for each act whether its write was sent.

```sh
node tools/shoot/writes.ts --sweep <folder with serve.sh and seed-write.sh> --out /tmp/writes --only team-restore
```
