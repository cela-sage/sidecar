#!/bin/sh
set -e
CHECKOUT=$(cd "$(dirname "$0")/../../.." && pwd)
DIR=${1:?usage: tools/shoot/readme/seed.sh <folder outside the checkout> [port], which builds Fernway, the README seed, and serves it}
PORT=${2:-4977}
case "$DIR" in
  /*) ;;
  *) echo "$DIR is not an absolute folder" >&2; exit 1 ;;
esac
case "$DIR/" in
  "$CHECKOUT"/*) echo "$DIR is inside the checkout, so no seed reaches git" >&2; exit 1 ;;
esac
[ -f "$CHECKOUT/.output-check/server/index.mjs" ] || { echo "no .output-check, run pnpm build first" >&2; exit 1; }
! lsof -tiTCP:"$PORT" -sTCP:LISTEN > /dev/null || { echo "another server listens on $PORT, so give a free port" >&2; exit 1; }
[ ! -e "$DIR" ] || [ -f "$DIR/.readme-seed" ] || { echo "$DIR holds something that is not a README seed, so nothing is removed" >&2; exit 1; }

rm -rf "$DIR"
mkdir -p "$DIR/claude/sidecar"
touch "$DIR/.readme-seed"
REPO=$DIR/fernway
NOW_MS=$(($(date +%s) * 1000))

git init -q -b main "$REPO"
git -C "$REPO" config user.name "Fernway seed"
git -C "$REPO" config user.email "seed@fernway.invalid"
printf '# Fernway\n\nTrail maps for hikers, online and off.\n' > "$REPO/README.md"
git -C "$REPO" add -A
git -C "$REPO" commit -q -m "Start the trail map app"

cat > "$DIR/claude-bin" <<'EOF'
#!/bin/sh
case "$1" in
  agents) exec cat "$CLAUDE_CONFIG_DIR/agents.json" ;;
  --safe-mode) cat "$CLAUDE_CONFIG_DIR/models.json"; exec cat > /dev/null ;;
  *) echo "the README seed starts no conversation: claude $1" >&2; exit 1 ;;
esac
EOF
cat > "$DIR/shell-bin" <<'EOF'
#!/bin/sh
echo "the README seed runs no command" >&2
exit 1
EOF
chmod +x "$DIR/claude-bin" "$DIR/shell-bin"

python3 - "$DIR" "$REPO" "$NOW_MS" <<'EOF'
import json, os, sys, datetime
DIR, REPO, NOW = sys.argv[1], sys.argv[2], int(sys.argv[3])
C = f"{DIR}/claude"
S = f"{C}/sidecar"
iso = lambda ms: datetime.datetime.fromtimestamp(ms / 1000, datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.") + f"{ms % 1000:03d}Z"
day = datetime.datetime.fromtimestamp(NOW / 1000).strftime("%Y-%m-%d")

def put(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w").write(text)

MODELS = [("claude-opus-5-6", "Opus 5.6"), ("claude-fable-5-2", "Fable 5.2"), ("claude-sonnet-5-6", "Sonnet 5.6"), ("claude-haiku-5-5", "Haiku 5.5"), ("claude-opus-5-5", "Opus 5.5"), ("claude-sonnet-5", "Sonnet 5")]
put(f"{C}/models.json", json.dumps({"type": "control_response", "response": {"request_id": "sidecar", "response": {"models": [
    {"value": id, "resolvedModel": id, "displayName": name} for id, name in MODELS]}}}) + "\n")
put(f"{S}/config.json", json.dumps({"surface": "desktop", "user": "Alex", "projects": [
    {"key": "fernway", "name": "Fernway", "token": "FW", "folders": [REPO], "lead": {"name": "Juno", "color": "#2E8B57"}}]}, indent=2))
put(f"{C}/.claude.json", json.dumps({"projects": {os.path.realpath(REPO): {"hasTrustDialogAccepted": True}}}))
put(f"{S}/projects/fernway/rule.md", "# Fernway\n\n**Owns:** trail maps for hikers, on the phone and the web.\n")
DOMAINS = {
    "product": ("Product", "what hikers see and do in the app", ["maps", "trips", "offline"]),
    "engineering": ("Engineering", "sync, builds and the platform under the app", ["sync", "platform"]),
    "marketing": ("Marketing", "how hikers find Fernway", ["website"]),
}
TEAMS = {
    "maps": ("Maps", "the map itself: layers, contours and routes drawn on it"),
    "trips": ("Trips", "planning a hike, sharing it and packing for it"),
    "offline": ("Offline", "regions kept on the phone for hikes with no signal"),
    "sync": ("Sync", "trips and tracks kept the same on every device"),
    "platform": ("Platform", "builds, crash reports and releases"),
    "website": ("Website", "fernway.app, its pages and the launch emails"),
}

def doc(slug, stamp, body):
    lines = "\n".join(f"{k + ':':<8} {v}" for k, v in stamp.items())
    put(f"{S}/artifacts/{slug}.md", f"<!-- artifact\nslug:    {slug}\n{lines}\n-->\n{body}")

for key, (name, owns, teams) in DOMAINS.items():
    put(f"{S}/projects/fernway/domains/{key}/rule.md", f"# {name}\n\n**Owns:** {owns}.\n")
    doc(f"fernway-{key}", {"title": name, "kind": "domain", "updated": day, "project": "fernway", "state": "running", "domain": key}, f"# {name}\n")
    for team in teams:
        title, team_owns = TEAMS[team]
        put(f"{S}/projects/fernway/teams/{team}/rule.md", f"# {title}\n\n**Owns:** {team_owns}.\n")
        doc(team, {"title": title, "kind": "permanent", "updated": day, "project": "fernway", "state": "running", "domain": key}, f"# {title}\n")

DOMAIN_OF = {team: key for key, (_, _, teams) in DOMAINS.items() for team in teams}
TICKETS = [
    ("elevation-profile-under-each-route", "Elevation profile under each route", "maps", "finished", "high", "A hiker sees how much climbing a route holds before they leave."),
    ("snap-a-drawn-route-to-the-trail", "Snap a drawn route to the nearest trail", "maps", "review", "high", "A route drawn by hand follows the real path, so its distance is right."),
    ("contour-lines-from-zoom-14", "Contour lines from zoom 14", "maps", "running", "medium", "Steep ground reads at a glance, the way it does on a paper map."),
    ("download-a-region-for-offline", "Download a region for offline use", "offline", "running", "high", "A hiker keeps the map of a whole valley for a trip with no signal."),
    ("storage-used-by-offline-maps", "Show the storage offline maps use", "offline", "todo", "medium", "A hiker sees what each region costs before they remove one."),
    ("share-a-trip-as-a-link", "Share a trip plan as a link", "trips", "todo", "high", "A friend opens the plan in a browser with no account."),
    ("packing-list-per-trip", "Packing list per trip", "trips", "backlog", "low", "The list starts from the last trip of the same length."),
    ("weather-along-the-route", "Weather along the route", "trips", "backlog", "medium", "The forecast for each part of the route at the hour the hiker reaches it."),
    ("edit-conflicts-on-shared-trips", "Resolve edit conflicts on shared trips", "sync", "blocked", "high", "Two people edit one trip offline and both edits survive."),
    ("retry-uploads-on-weak-signal", "Retry uploads on a weak signal", "sync", "review", "medium", "A recorded track reaches the server once the phone finds a signal."),
    ("crash-reports-with-the-route", "Crash reports with the route attached", "platform", "backlog", "low", "A crash on a route can be replayed on that route."),
    ("trail-conditions-page", "Trail conditions page", "website", "running", "medium", "Each popular trail gets a page with the latest reports from hikers."),
    ("spring-launch-email", "Spring launch email", "website", "todo", "medium", "Everyone on the waitlist hears about offline maps the day they ship."),
    ("import-a-gpx-track", "Import a GPX track", "trips", "archived", "medium", "A hiker follows a route a friend sent them."),
    ("night-colours-for-the-map", "Night colours for the map", "maps", "archived", "low", "The map reads in the dark without blinding anyone."),
]
for n, (slug, title, team, state, priority, impact) in enumerate(TICKETS, 1):
    stamp = {"id": f"FW-{n}", "title": title, "updated": day, "project": "fernway", "state": state, "domain": DOMAIN_OF[team], "team": team, "label": "refined", "priority": priority}
    if state in ("finished", "review"):
        stamp["testing"] = "qa,you"
    body = f"# {title}\n\n## Problem\n\nHikers ask for it in every round of feedback.\n\n## Pain point\n\nWithout it they leave the app for a paper map.\n\n## Solution\n\nBuilt by the {TEAMS[team][0]} team.\n\n## Impact\n\n{impact}\n"
    doc(slug, stamp, body)

snap = "snap-a-drawn-route-to-the-trail"
snap_body = (
    "# Snap a drawn route to the nearest trail\n\n"
    "## Problem\n\nHikers plan a route by drawing it with a finger, and the line they draw follows no real path.\n\n"
    "## Pain point\n\nHand-drawn routes come out 10 to 30 percent shorter than the walk, with lines that cross lakes and cliffs, so the time estimate is wrong before the hike starts.\n\n"
    "## Solution\n\nWhen the finger lifts, the route snaps to the nearest mapped trail within 200 m, using the same trail graph as turn-by-turn. A segment with no trail that close stays as drawn and shows dashed. Water and cliffs are hard edges in the graph.\n\n"
    "| Case | What the hiker sees |\n|---|---|\n| Trail within 200 m | The line jumps onto the trail |\n| No trail nearby | A dashed line, marked off trail |\n| Line across a lake | The shore path |\n\n"
    "## Impact\n\nThe distance shown matches the trail, within 2 percent, and the time estimate with it. Theo and Iris tried it on 40 routes from last summer's trips.\n\n"
)
doc(snap, {"id": "FW-2", "title": "Snap a drawn route to the nearest trail", "updated": day, "project": "fernway", "state": "review", "domain": "product", "team": "maps", "label": "refined", "priority": "high", "testing": "qa,you"}, snap_body)

ENC = "-" + REPO.strip("/").replace("/", "-").replace(".", "-")
PEOPLE = [
    ("fe110001", "Juno leads Fernway", "project-lead", {"role": "PL"}, "Juno", 7, True,
     "What's new today?", "Contour lines run well on the oldest phone we support, and FW-2 is in review."),
    ("fe110002", "Nora on Fernway product", "domain-lead", {"role": "DL", "domain": "product"}, "Nora", 19, True,
     "Where is offline at?", "Regions already download on Kai's branch. One call is yours: can a download use mobile data? I asked you in #fernway-product."),
    ("fe110003", "Theo leads Maps", "accountable-lead", {"role": "AL", "team": "maps"}, "Theo", 44, True,
     "Plan the next map work.", "Snapping is in review and Iris is on the contour lines."),
    ("fe110004", "Iris on contour lines", "individual-contributor", {"role": "IC", "team": "maps"}, "Iris", 31, True,
     "Draw contour lines from zoom 14.", "Contours are in, 6 ms a frame on the test phone."),
    ("fe110005", "Kai on offline regions", "individual-contributor", {"role": "IC", "team": "offline"}, "Kai", 12, True,
     "Download a region for offline use.", "Regions download now, and pick up again after a lost signal."),
    ("fe110006", "Mara on Fernway engineering", "domain-lead", {"role": "DL", "domain": "engineering"}, "Mara", 25, True,
     "What blocks sync?", "One choice: whose edit wins when two people change a trip."),
    ("fe110007", "Bram on upload retries", "individual-contributor", {"role": "IC", "team": "sync"}, "Bram", 38, False,
     "Retry uploads on a weak signal.", "Uploads retry with backoff and are in review."),
    ("fe110008", "Lina on Fernway marketing", "domain-lead", {"role": "DL", "domain": "marketing"}, "Lina", 52, True,
     "Draft the trail conditions page.", "It's drafted, with the three most visited trails."),
    ("fe110009", "Sol on trip sharing", "individual-contributor", {"role": "IC", "team": "trips"}, "Sol", 3, False,
     "Scope trip sharing.", "Sharing is scoped and in todo."),
    ("fe110010", "Chief of Staff", "executive-assistant", {"role": "EA"}, "Chief of Staff", 3, True,
     "what needs me today?", "Two things, both in Fernway. Theo's elevation profile waits for your sign-off, and Nora asks if downloads can use mobile data."),
]
agents = []
EARLIER = {
    "fe110002": [
        ("Plan the offline work for the spring release.", "On it. Two tickets, FW-4 and FW-5, and Kai starts with the download."),
        ("Keep downloads small, people have old phones.", "Done, a whole valley is about 180 MB now."),
    ],
}
for key, title, setting, _, _, _, online, ask, reply in PEOPLE:
    sid = f"{key}-0000-4000-8000-{key}0000"
    row = {"id": key, "sessionId": sid, "cwd": REPO, "name": title, "state": "idle" if online else "done", "kind": "background", "startedAt": NOW - 7_200_000}
    if online:
        row |= {"pid": 1, "status": "idle"}
        put(f"{C}/sessions/seed-{key}.json", json.dumps({"pid": 1, "sessionId": sid, "cwd": REPO, "name": title, "status": "idle", "statusUpdatedAt": NOW, "startedAt": NOW - 7_200_000, "updatedAt": NOW, "version": "2.1.348"}))
    agents.append(row)
    put(f"{C}/jobs/{key}/state.json", json.dumps({"state": "idle" if online else "done", "name": title, "sessionId": sid, "resumeSessionId": sid, "daemonShort": key, "cwd": REPO, "backend": "daemon", "createdAt": iso(NOW - 7_200_000), "updatedAt": iso(NOW - 7_100_000)}))
    base = {"isSidechain": False, "sessionId": sid, "cwd": REPO, "gitBranch": "main", "version": "2.1.348", "userType": "external", "entrypoint": "cli", "sessionKind": "bg"}
    lines = [
        {"type": "agent-setting", "agentSetting": setting, "sessionId": sid},
        {"type": "mode", "mode": "normal", "sessionId": sid},
    ]
    parent = None
    turns = [*EARLIER.get(key, []), (ask, reply)]
    last = NOW - (300_000 if key == "fe110010" else 7_200_000)
    for n, (said, answered) in enumerate(turns, 1):
        at = last + (n - len(turns)) * 900_000
        user, assistant = f"{key}-user-0000-0000-{n:012d}", f"{key}-reply-0000-0000-{n:012d}"
        lines.append(base | {"parentUuid": parent, "type": "user", "uuid": user, "timestamp": iso(at), "permissionMode": "default", "promptSource": "typed", "message": {"role": "user", "content": said}})
        lines.append(base | {"parentUuid": user, "type": "assistant", "effort": "high", "uuid": assistant, "timestamp": iso(at + 30_000), "message": {"model": "claude-opus-5-6", "id": f"msg_seed_{key}_{n}", "type": "message", "role": "assistant", "content": [{"type": "text", "text": answered}], "stop_reason": "end_turn", "usage": {"input_tokens": 10, "output_tokens": 10}}})
        parent = assistant
    put(f"{C}/projects/{ENC}/{sid}.jsonl", "".join(json.dumps(line) + "\n" for line in lines))
put(f"{C}/agents.json", json.dumps(agents, indent=2))
put(f"{DIR}/people.json", json.dumps([[key, seat, name, icon] for key, _, _, seat, name, icon, *_ in PEOPLE]))
EOF

# A hand-made database would miss the search tables' extension, so the server makes it on a first start.
LOG=$DIR/first-start.log
env -i HOME="$HOME" USER="$USER" PATH="$PATH" CLAUDE_CONFIG_DIR="$DIR/claude" CLAUDE_BIN="$DIR/claude-bin" SHELL="$DIR/shell-bin" NITRO_HOST=127.0.0.1 NITRO_PORT="$PORT" SIDECAR_ROOT="$CHECKOUT" node "$CHECKOUT/.output-check/server/index.mjs" > "$LOG" 2>&1 &
FIRST=$!
for _ in $(seq 1 60); do curl -s -o /dev/null "http://127.0.0.1:$PORT/api/sessions" && break; sleep 1; done
sleep 3
kill "$FIRST"; wait "$FIRST" 2>/dev/null || true
DB=$DIR/claude/sidecar/sidecar.db
sqlite3 "$DB" "pragma wal_checkpoint(TRUNCATE);" > /dev/null

python3 - "$DB" "$NOW_MS" "$DIR/people.json" <<'EOF'
import hashlib, json, os, sqlite3, sys, datetime
db, NOW = sqlite3.connect(sys.argv[1]), int(sys.argv[2])
PEOPLE = json.load(open(sys.argv[3]))
iso = lambda ms: datetime.datetime.fromtimestamp(ms / 1000, datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.") + f"{ms % 1000:03d}Z"
for table in ("documents", "entries", "asks", "events"):
    db.execute(f"delete from {table}")
def doc(kind, key, value):
    db.execute("insert into documents (kind, key, at, value) values (?, ?, ?, ?)", (kind, key, NOW, json.dumps(value)))
for key, seat, name, icon in PEOPLE:
    doc("seat", key, seat if seat["role"] == "EA" else seat | {"project": "fernway"})
    doc("face", key, {"key": key, "project": "fernway", "name": name, "icon": icon, "removed": False})
doc("ticket-counter", "FW", 15)
doc("chat-reactions", "fe110002", {
    "fe110002-user-0000-0000-000000000002:0": [{"at": NOW, "by": "agent", "emoji": "👍"}],
    "fe110002-reply-0000-0000-000000000002:0": [{"at": NOW, "by": "you", "emoji": "🔥"}]})
threads = [
    {"id": "fe11c001", "n": 1, "by": "user", "at": iso(NOW - 5_400_000), "updated": iso(NOW - 4_800_000),
     "body": "What happens when the nearest trail is more than 200 m away? I'd rather keep the hand-drawn line than jump to a path the hiker never meant.",
     "status": "open", "anchor": {"label": "Solution", "quote": "the route snaps to the nearest mapped trail within 200 m", "text": "the route snaps to the nearest mapped trail within 200 m"},
     "replies": [{"id": "fe11r001", "by": "claude", "at": iso(NOW - 4_800_000), "body": "Past 200 m the segment stays as drawn and shows dashed, so the hiker sees it is off trail. I added that to the Solution."}]},
    {"id": "fe11c002", "n": 2, "by": "user", "at": iso(NOW - 3_000_000), "updated": iso(NOW - 2_400_000),
     "body": "Does the distance in the header update right after the snap?",
     "status": "resolved", "resolvedBy": "claude", "anchor": {"label": "Impact", "quote": "the distance shown matches the trail, within 2 percent", "text": "the distance shown matches the trail, within 2 percent"},
     "replies": [{"id": "fe11r002", "by": "claude", "at": iso(NOW - 2_400_000), "body": "Yes, it is recomputed from the snapped line in the same frame, and the elevation profile below it follows."}]},
    {"id": "fe11c003", "n": 3, "by": "user", "at": iso(NOW - 1_200_000), "updated": iso(NOW - 900_000),
     "body": "Lakes: make sure a route across water snaps to the shore path, not straight across.",
     "status": "resolved", "resolvedBy": "claude", "anchor": {"label": "Pain point", "quote": "lines that cross lakes and cliffs", "text": "lines that cross lakes and cliffs"},
     "replies": [{"id": "fe11r003", "by": "claude", "at": iso(NOW - 900_000), "body": "Done. Water is a hard edge in the trail graph now, so the snap takes the shore path."}]},
]
snap = os.path.realpath(f"{os.path.dirname(sys.argv[1])}/artifacts/snap-a-drawn-route-to-the-trail.md")
doc("comments", f"{os.path.basename(snap)[:-3]}--{hashlib.sha1(snap.encode()).hexdigest()[:6]}", {"threads": threads})
LIMITS = [
    {"kind": "five_hour", "percentUsed": 45, "resetsAt": iso(NOW + 9_000_000)},
    {"kind": "seven_day", "percentUsed": 26, "resetsAt": iso(NOW + 280_000_000)}]
LOADED = [
    ("rules", {"rules/sidecar.md": 4_900, "fernway/CLAUDE.md": 3_100}),
    ("skills", {"contour-check": 900, "review": 760, "run": 640}),
    ("mcp", {"mapbox": 2_800}),
    ("agents", {"sidecar:individual-contributor": 420, "sidecar:qa": 310, "Explore": 300})]
def filled(said, summary):
    talk = {"Tool results": said * 6 // 10, "Tool calls": said * 2 // 10, "What it wrote": said // 10, "Messages it got": said // 10}
    # Claude Code gives no items for its own prompt and tools.
    parts = [{"kind": "system", "tokens": 4_200}, {"kind": "tools", "tokens": 12_200}] + [{"kind": kind, "tokens": sum(made.values()), "items": [{"name": name, "tokens": tokens} for name, tokens in made.items()]}
             for kind, made in [*LOADED, ("conversation", talk)]]
    if summary:
        parts.insert(-1, {"kind": "summary", "tokens": summary})
    used = sum(part["tokens"] for part in parts)
    return {"context": {"window": 1_000_000, "tokens": used, "percent": round(used / 10_000)}, "rateLimits": LIMITS,
            "breakdown": {"model": "claude-opus-5-6", "parts": parts, "autoCompactPercent": 92}}
for (key, *_), said, summary in zip(PEOPLE, (61_000, 138_000, 174_000, 212_000, 147_000, 92_000, 164_000, 42_000, 353_000, 21_000), (0, 0, 19_000, 24_000, 0, 0, 0, 0, 0, 0)):
    doc("usage", key, {"at": NOW, "usage": filled(said, summary)})
doc("plan", "account", LIMITS)

def entry(stream, body, at):
    db.execute("insert into entries (stream, at, body) values (?, ?, ?)", (stream, iso(at), json.dumps({"at": iso(at)} | body)))
def join(stream, n, key, at, offline=False):
    name = next(name for k, _, name, _ in PEOPLE if k == key)
    role = next(seat["role"] for k, seat, _, _ in PEOPLE if k == key)
    entry(stream, {"id": f"fe11{n}", "kind": "join", "key": key, "title": name, "role": role} | ({"offline": True} if offline else {}), at)
def post(stream, n, by, text, at, keys=(), thread=None, user=False):
    mentions = {"keys": list(keys), "outside": []} | ({"user": True} if user else {})
    entry(stream, {"id": f"fe11{n}", "kind": "post", "by": by, "text": text, "mentions": mentions} | ({"thread": f"fe11{thread}"} if thread else {}), at)
def react(stream, post_n, by, emoji, at):
    entry(stream, {"id": f"fe11{post_n}{by[-2:]}", "kind": "react", "post": f"fe11{post_n}", "by": by, "emoji": emoji}, at)

start = NOW - 6_000_000
maps = "channel:maps"
join(maps, "a001", "fe110003", start)
join(maps, "a002", "fe110004", start + 1_000)
join(maps, "a003", "fe110002", start + 2_000)
post(maps, "a010", "fe110003", "@Iris FW-3 is yours. The elevation tiles are already in the style, so it's one new layer.", start + 60_000, keys=["fe110004"])
post(maps, "a012", "fe110003", "FW-2 is in review. A route across a lake takes the shore path now.", start + 1_800_000)
post(maps, "a013", "fe110004", "Contours are in, 6 ms a frame on the test phone.", start + 3_600_000)
post(maps, "a014", "fe110003", "Ran it on the oldest Android we support too, 11 ms. Fine for now.", start + 3_900_000, thread="a013")
post(maps, "a015", "fe110002", "Agreed. Ship it behind the layer toggle, so old phones can turn it off.", start + 4_200_000, thread="a013")
post(maps, "a016", "fe110004", "Done, it's under Layers and on by default.", start + 4_500_000, thread="a013")
react(maps, "a013", "fe110002", "👍", start + 3_700_000)
react(maps, "a013", "fe110003", "🎉", start + 3_750_000)
react(maps, "a012", "fe110002", "👀", start + 1_900_000)
post(maps, "a017", "fe110003", "@Nora the elevation profile is done and waits on Alex. Trail difficulty colours are next.", start + 5_100_000, keys=["fe110002"])

product = "channel:fernway-product"
join(product, "b001", "fe110002", start)
join(product, "b002", "fe110003", start + 1_000)
join(product, "b003", "fe110005", start + 2_000)
join(product, "b004", "fe110009", start + 3_000, offline=True)
post(product, "b010", "fe110005", "Regions download now, and pick up again after a lost signal. A whole valley is about 180 MB.", start + 2_400_000)
raise_text = "@user Yes or no: may an offline download use mobile data when the hiker turns that on? Kai's build allows Wi-Fi only, which is safe, but people at a trailhead often have no Wi-Fi."
post(product, "b011", "fe110002", raise_text, start + 5_400_000, user=True)
ask = {"id": "raise:fe11b011", "kind": "mention", "from": "fe110002", "slug": "fernway-product", "source": "fe11b011", "what": raise_text[6:],
       "detail": {"slug": "fernway-product", "title": "Product", "post": "fe11b011", "from": "fe110002", "text": raise_text, "at": iso(start + 5_400_000)},
       "at": iso(start + 5_400_000), "state": "open"}
db.execute("insert into asks (id, kind, slug, state, at, closed, body) values (?, ?, ?, ?, ?, ?, ?)", (ask["id"], "mention", "fernway-product", "open", iso(start + 5_400_000), None, json.dumps(ask)))

sync = "channel:sync"
join(sync, "c001", "fe110006", start)
join(sync, "c002", "fe110007", start + 1_000)
post(sync, "c010", "fe110007", "A track recorded offline reaches the server now, once the phone finds a signal.", start + 3_000_000)

website = "channel:website"
join(website, "d001", "fe110008", start)
post(website, "d010", "fe110008", "The trail conditions page is drafted. Reports older than a week fade out.", start + 2_000_000)
db.commit()
db.execute("pragma wal_checkpoint(TRUNCATE)")
EOF
rm "$DIR/people.json"

echo "the README seed is built in $DIR, serving it on http://127.0.0.1:$PORT"
exec env -i HOME="$HOME" USER="$USER" PATH="$PATH" CLAUDE_CONFIG_DIR="$DIR/claude" CLAUDE_BIN="$DIR/claude-bin" SHELL="$DIR/shell-bin" NITRO_HOST=127.0.0.1 NITRO_PORT="$PORT" SIDECAR_ROOT="$CHECKOUT" node "$CHECKOUT/.output-check/server/index.mjs"
