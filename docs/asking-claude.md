# Asking Claude

The Chief of Staff's door sits at the bottom right of every screen, the mascot with what the Chief of Staff is doing and
how many workstreams wait in the inbox. The pill and the panel are one surface: a click on Ask grows the pill's box into
the panel's with the drawer curve over `--duration-base`, the collapse shrinks it back over `--duration-snappy`,
the panel's height eases the same way as its content grows, and reduced motion leaves only the crossfade. ⌥↵ and
esc open and close it at once, since the motion contract never animates a keyboard toggle. Ask, or ⌥↵, opens it on the open project's Chief of Staff,
awake or asleep, and what you write goes to it through `/api/sessions/:key/message`. What you are looking at, the
conversation in front or the workstream in front, is offered above the field as a dashed suggestion and never goes with
a message by itself: a click on it, or taking one of the prompt's suggestions, makes it the chip that goes with
your message, × takes it off, and it starts again as a suggestion whenever what is in front changes. A workstream's
slug goes with the message so it lands in that workstream's history. The door follows the Chief of Staff's turn off the conversation bus from a snapshot of its
transcript, so the Chief of Staff's face in the door's head and the step line under your message say what it is doing now, reading a file, running a
command or thinking, and that line breathes until it answers. Whether it works is read from
`conversation.changed` for its key, and only the last open message carries that line. A message sent while it is
mid-turn shows as queued until the queue hands it over, and once handed over it joins the turn already running, so
the earlier message loses its line and the one answer lands under the last. Beside that it shows a receipt for each workstream it moves, with Undo when it took one out of the inbox. A receipt keeps only the slug and the state change, and reads the workstream's project and title from the catalogue each time it is drawn, so an assign or a rename after the move shows at once, and a workstream that leaves the catalogue keeps the last title it had. Then comes its answer, and the question it asks
back in amber, with an AskUserQuestion drawn whole: its header, the question, each option with its description,
and whether it takes one pick or several. Each question ends on a free text row, as in Claude Code, and a permission
prompt has none. Clicking an option answers it, Enter or Send answers with the typed words, a multi-select collects its
picks and any typed words and sends them on Send, and several questions go back together once each has a pick, posted to
`POST /api/asks/question:<ref>/answer` with the call's tool id and the answers keyed by question text. The door and the
chat learn the question from `question.changed` into one `$questions` store and draw it with the same
`QuestionAsk`, so a pick in either closes the other. The mod hands
them to the waiting call, so the terminal's dialog closes and the model reads the same result a pick in the
terminal gives. The terminal stays a place to answer, with an Attach beside the options, and whichever answers
first wins. A message typed in the field still waits in the queue behind the open question, and an answer
the session never takes, one without Sidecar's mod or already answered, says so and points at the terminal.
The block goes back to working once the answer lands. The header's Chief of Staff name opens a menu with every
Chief of Staff, each with its mark from the turn bus, as the tree draws it, and its key. Each project has its own
Chief of Staff, a conversation seated EA on that project, and `POST /api/assistant` takes the open project's key, or
the configured home's with none, and wakes that project's Chief of Staff and delivers while it exists, so your message
lands in the same conversation with its whole history. A project with no Chief of Staff starts one on the first
message through the same route, which runs `claude --bg --agent executive-assistant` seated on that project in its
folder, and no other project's starts. The agent and the home are set by `assistant: { agent, project }` in
`~/.claude/sidecar/config.json`. An @ in the field lists everyone in the tree, and picking one writes their
title and key into the prompt, so Chief of Staff knows whom you mean while the message still goes to it. Route the
backlog, a chip of the empty door, asks Chief of Staff for one route ask that holds every unassigned ticket.

A file pasted or dropped into the field, of any type, uploads to `POST /api/uploads?name=<file name>`, which saves
it under `~/.claude/sidecar/uploads/door/` with its own name made safe and a `-2` when that name is taken, keeps the
20 MB cap, and returns its absolute path. The field shows it as `@name` drawn as its own mark, a paperclip in the
info tint, which the conversation picker never reads as a pick, and the message carries one `Attached: /path` line
per file still named in it, never the file's content, so the Chief of Staff reads it with its own tools. An image shows
above the field as a thumbnail chip with its name and a ×, which takes its `@name` out of the text, and hovering it
previews the picture.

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
