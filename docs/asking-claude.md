# Asking Claude

The Project Lead has a chat like every agent, the first row of the sidebar, and it is where Sidecar opens until you have
been somewhere else. ⌘K turns the one prompt at the foot to it from any screen, and esc gives the prompt back. The words you say
there and its answers stand above the prompt while you stay, and in its chat from then on. On the board the prompt is
the Project Lead's already, and ⌘K in Settings goes back to where you were.

Each project has its own Project Lead, a conversation seated PL on that project. A message goes to it through
`POST /api/sessions/:key/message`, which wakes it when it is offline, so it lands in the same conversation with its whole
history. A project that has none starts one on the first message through `POST /api/assistant`, which runs
`claude --bg --agent executive-assistant` seated on that project in its folder, and no other project's starts. The agent
and the home are set by `assistant: { agent, project }` in `~/.claude/sidecar/config.json`.

What waits on you stands over its messages, each question with its own answers, described under
[Workstreams](workstreams.md). A question it asks itself shows in its chat like any agent's, with each option and
its description, and ends on a free text row. A pick goes to `POST /api/asks/question:<ref>/answer` with the call's tool id and the
answers keyed by question text, and the mod hands them to the waiting call, so the terminal's dialog closes and the model
reads the same result a pick in the terminal gives. The terminal stays a place to answer, and whichever answers first
wins. A message typed in the prompt still waits in the queue behind the open question.

A file pasted or dropped into a prompt, of any type, uploads to `POST /api/uploads?name=<file name>`, which saves
it under `~/.claude/sidecar/uploads/prompt/` with its own name made safe and a `-2` when that name is taken, keeps the
20 MB cap, and returns its absolute path. The message carries one `Attached: /path` line per file, never the file's
content, so the agent reads it with its own tools. An image shows in the prompt as a thumbnail chip with its name and a ×.

A selection's Ask Claude chip asks a blank Claude on the side: it opens a side question card where
you picked, under the lines in Review and Files or in an artifact's margin, and posts to
`POST /api/sessions/<key>/ask`. That is a fresh `claude -p` on Sonnet with no conversation and none of your configuration (no setting
sources, hooks, MCP servers or slash commands), whose only tools are Read, Glob and Grep in the session's
folder, plus the picked file's folder through `--add-dir` when it sits outside. It stops after 8 turns or
two minutes, and with the session's folder gone it reads nothing. Its first question carries the place
and the picked lines numbered from the file, so a "line 14" in the answer is the file's line 14, and Send
to conversation hands the place, a short quote and the exchanges over as your next message, with
whatever is still in the field as its last paragraph. The threads live in the `$sideQuestion` store, in
memory only like `/btw`.
