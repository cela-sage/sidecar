# The log

Sidecar keeps a record of what happened on your Mac: what broke, what was refused, which messages arrived and what was
slow. When something goes wrong, it says where to look. It stays on your Mac, and Sidecar sends it nowhere.

## Where it is

One file per day, in `~/.claude/sidecar/log`, each named after its date in UTC, such as `2026-12-25.jsonl`. This opens
the folder in Finder:

```bash
open ~/.claude/sidecar/log
```

Sidecar keeps the last seven days and deletes the rest. You can delete any file yourself at any time.

## Send it with an issue

1. [Open an issue](https://github.com/cela-sage/sidecar/issues/new) and say what you did and what happened.
2. Drag in the file of the day it happened. Each file opens with your Sidecar, Claude Code and macOS versions, so one is
   enough.
3. Say about what time it was, since the times in the file are in UTC.

An issue on GitHub can be read by others, so look the file through first. It shows when you worked, which models and
roles your agents ran on, and how many messages you sent, with none of the words. Attach that file and not
`~/.claude/sidecar/server.log`, which is the server's raw output and can quote your messages and folder names.

## What it never holds

Message text, prompts, code, file contents, cookies, keys, and the names of your projects and folders.

- An error is kept as its kind and its place in Sidecar's code. Its sentence is kept only when Sidecar's code holds that
  very sentence, because anything filled into it could be yours. One from macOS is kept as the part of the system it
  came from and its number.
- A project or a folder shows as a code of eight characters. It is the same one each time on your Mac and says nothing on
  any other.
- A conversation shows as its key, the eight characters Sidecar's own commands take.

## Read a line

Each line is one thing that happened. `at` says when, and `from` says who saw it: the server, the window, the Mac app or
the mod in Claude Code.

```json
{"at":"2026-12-25T08:15:19.393Z","from":"server","kind":"message","did":"sent","by":"you","key":"fe110002","ms":412}
{"at":"2026-12-25T08:15:20.218Z","from":"server","kind":"refused","ask":"POST /api/sessions/stop-all","status":403,"says":"Only the signed Sidecar can do this","place":"server/utils/artifact/own-page.ts:37"}
```

| `kind`       | What it tells                                                                                                                                  |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `setup`      | The versions of Sidecar, Claude Code, Node, Electron and macOS, and whether you are signed in                                                  |
| `error`      | Something broke: `place` is where, `trail` the calls that led there, `caught` where Sidecar noticed                                            |
| `note`       | A line the server or the app writes about its own work, by its place                                                                           |
| `refused`    | A request that got no for an answer, with the reason and, from the window, the code behind the button                                          |
| `failed`     | A `claude` command, a hook of the mod or a process of the Mac app that ended badly                                                             |
| `message`    | A message was sent, lost, read or answered, and `ms` says how long that took                                                                   |
| `agent`      | An agent started, failed to start, woke, fell asleep by itself, worked, went idle, moved to a new key, crashed, ended or went home, with its model and `context`, how full its context is in percent |
| `slow`       | The window froze for 0.3 seconds or more, the server for 0.5, a request took over 1 second, or a command over 5                                |
| `connection` | The server, the window's link to it, the mod, your sign-in, the Mac app or the Mac itself went up or down                                      |
| `leftover`   | A script, a worktree or a conversation still there after its agent is gone                                                                     |
| `update`     | How far the Mac app got on the way to its next version, and which one                                                                          |

The same error, refusal or slow moment again within a minute is counted, and told once more with `times`.
