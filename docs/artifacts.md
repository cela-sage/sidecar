# Artifacts and their comments

Every page in the artifacts folder lists in the Artifacts face, a `.html`, a `.md` or a `.ipynb` notebook, and
each conversation shows the pages it wrote, read off `~/.claude/artifacts/session-<key>`, the list a
conversation's writes are recorded in. A `.md` that list records under `~/.claude/jobs` is a job's scratch and
never lists. A page that list records for the first time while Sidecar is running gets a toast that opens it. A page carries a comment layer, and a `.md` is commented in Sidecar,
which keeps its threads in one trailing `<!-- rv:seed -->` comment, or in Sidecar's database for a
`.md` outside the folder and for a notebook or an image anywhere. `sidecar comments <slug>` prints the threads
and answers them, and picks up a page's Save from `~/Downloads` when Sidecar is not running.

An open artifact follows its file. Sidecar keeps one watch per open file and draws the page again when
what it renders changes, putting the block that was at the top of the pane back where it was, so Claude
rewriting a plan you are reading leaves you on the same paragraph. A comment written into a page's own seed,
or a write Sidecar made itself, never reloads it.

The list keeps one watch on the whole folder too, so `GET /api/artifacts` reads again only the files that
watch reported, or that a `task.changed` or `artifact.created` names, and never lists the folder on each call.
It and `GET /api/sessions` send an `ETag`, and a read whose `If-None-Match` still matches gets a 304 with no
body, which the app's browser cache answers from what it already holds.

Every artifact sits in the same browser frame. The address island in the middle shows a site's title and
host, or a file's name and folder, and ⌘L edits it: an address or a search opens a site, and `~/…`, `/…` or
`file:///…` opens the file, which Open a URL above the list takes as well. Back, forward and reload show only
for a site, since a file refreshes itself, and ⌘R reads either again. Hovering a link shows where it goes in
the bottom left corner, the path as `~/…` for a file, cut in the middle when it is long so the host and the
file name both stay in view. Resting on a web link for a moment grows that address into a card with the
page's title, description, image and site, read off its head by `/api/web/preview`, which a remote page's
link to this machine never reaches. The open-outside action sends a site to your browser and a file to its own app.
