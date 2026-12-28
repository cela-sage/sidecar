# Asking Claude

Chief of Staff is one for all of Sidecar and belongs to no project. ⌘K brings it over the whole project from any screen, and
esc sends it back to its button beside Settings. In Settings the prompt is always its. What was said within the last hour is
there each time, and scrolling up brings what came before. When it answers after you left, a dot stands on its button until
you look. For a longer talk, press ⌘K again or the arrows beside esc: the chat opens to the whole window, one level above your
projects, and they stand in the sidebar with what waits in each. Press one to go in, or esc to go back to where you were. It
knows what needs you in every project, changes your settings with `sidecar settings`, starts a project, gives one
another name, face or folder, asks to remove one, and hands a project's work to whoever leads it with
`sidecar relay --project`. It reads what a project's domains and teams own, and any of their rules, when you ask about them or an
answer needs them, and passes a change to a rule to the Project Lead. A question about several projects goes to each one's lead, who answers Chief of Staff, and it texts you
one answer. The rare long job no project owns goes to a little one of its own, as [Long jobs](workstreams.md#long-jobs) tells.

Each project has a Project Lead with a name of its own, in the main colour of the project's logo. It has a chat like every
agent, the first row of the sidebar, and it is where Sidecar opens until you have been somewhere else. On the board and over
the rules the prompt is the Project Lead's.

Both are lasting conversations, Chief of Staff seated EA on no project and a Project Lead seated PL on its own. A message
goes to one through `POST /api/sessions/:key/message`, which wakes it when it is offline, so it lands in the same
conversation with its whole history. The first message starts it through `POST /api/assistant`, which runs
`claude --bg --agent executive-assistant` in `~/.claude/sidecar/projects`, or `project-lead` in the folder there of the
`project` it names.
Another agent and the project that conversations with no other home start in are set by `assistant: { agent, project }` in
`~/.claude/sidecar/config.json`.

What waits on you stands over the Project Lead's messages, each question with its own answers, described under
[Workstreams](workstreams.md). A question a lead asks itself shows in its chat like any agent's, with each option and
its description, and ends on a free text row. A pick goes to `POST /api/asks/question:<ref>/answer` with the call's tool id and the
answers keyed by question text, and the mod hands them to the waiting call, so the terminal's dialog closes and the model
reads the same result a pick in the terminal gives. The terminal stays a place to answer, and whichever answers first
wins. A message typed in the prompt still waits in the queue behind the open question.

A file of up to 20 MB pasted, picked or dropped into a prompt, of any type, uploads to `POST /api/uploads?name=<file name>`,
which saves it under `~/.claude/sidecar/uploads/prompt/` with its own name made safe and a `-2` when that name is taken, and
returns its absolute path. A bigger one, such as a recording, stays where you keep it: the app sends its path to
`POST /api/uploads/original`, which notes that you attached it, so every chat may show it. The message carries one
`Attached: /path` line per file, never the file's content, so the agent reads it with its own tools. An image shows in the
prompt as a thumbnail chip with its name and a ×, and once sent, an image, a video or a sound shows under your words, where
a file you moved or deleted since is named instead.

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
