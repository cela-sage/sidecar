import type { Moment } from "../moment.ts";

const WEEKS = `\`\`\`svg
<svg viewBox="0 0 640 176">
  <text class="ink-title" x="0" y="14">Downloads that finished, by week</text>
  <rect class="ink-bar" x="0" y="87" width="96" height="57" />
  <rect class="ink-bar" x="112" y="82" width="96" height="62" />
  <rect class="ink-bar" x="224" y="84" width="96" height="60" />
  <rect class="ink-bar ink-main" x="336" y="50" width="96" height="94" />
  <path class="ink-line" d="M0 144H432" />
  <text class="ink-note" x="48" y="166" text-anchor="middle">Nov 24, 57%</text>
  <text class="ink-note" x="160" y="166" text-anchor="middle">Dec 1, 62%</text>
  <text class="ink-note" x="272" y="166" text-anchor="middle">Dec 8, 60%</text>
  <text class="ink-note" x="384" y="166" text-anchor="middle">Dec 15, 94%</text>
</svg>
\`\`\``;

const ZOOM = `\`\`\`html
<div class="ink-panel">
  <h3>How much detail to save</h3>
  <label>Zoom <input id="zoom" type="range" min="13" max="16" value="15" /> <output id="level">15</output></label>
  <div class="ink-stats">
    <div class="ink-stat"><b id="size">180 MB</b><span>for one valley</span></div>
    <div class="ink-stat"><b id="shows">every path</b><span>is what you see</span></div>
  </div>
</div>
<script>
  const sizes = { 13: "50 MB", 14: "95 MB", 15: "180 MB", 16: "340 MB" };
  const shows = { 13: "main roads", 14: "main paths", 15: "every path", 16: "single rocks" };
  zoom.oninput = () => {
    level.textContent = zoom.value;
    size.textContent = sizes[zoom.value];
    document.getElementById("shows").textContent = shows[zoom.value];
  };
</script>
\`\`\``;

const STEPS = `\`\`\`mermaid
flowchart TD
  A[Get the list of all 400 squares] --> B[Save one square, tick it off]
  B --> C{Signal?}
  C -->|yes| B
  C -->|no| D[Wait]
  D -->|it is back| E[Find the first square with no tick]
  E --> B
\`\`\``;

const SHARES = `\`\`\`svg
<svg viewBox="0 0 640 184">
  <text class="ink-title" x="0" y="14">Trips shared, by week</text>
  <rect class="ink-bar" x="0" y="140" width="80" height="12" />
  <rect class="ink-bar" x="96" y="137" width="80" height="15" />
  <rect class="ink-bar" x="192" y="138" width="80" height="14" />
  <rect class="ink-bar ink-main" x="288" y="111" width="80" height="41" />
  <rect class="ink-bar" x="384" y="89" width="80" height="63" />
  <rect class="ink-bar" x="480" y="64" width="80" height="88" />
  <path class="ink-line" d="M0 152H560" />
  <text class="ink-note" x="40" y="174" text-anchor="middle">Nov 3, 12</text>
  <text class="ink-note" x="136" y="174" text-anchor="middle">Nov 10, 15</text>
  <text class="ink-note" x="232" y="174" text-anchor="middle">Nov 17, 14</text>
  <text class="ink-note" x="328" y="174" text-anchor="middle">Nov 24, 41</text>
  <text class="ink-note" x="424" y="174" text-anchor="middle">Dec 1, 63</text>
  <text class="ink-note" x="520" y="174" text-anchor="middle">Dec 8, 88</text>
</svg>
\`\`\``;

const TRIP = `\`\`\`svg
<svg viewBox="0 0 640 340">
  <rect class="ink-area" x="190" y="0" width="260" height="340" />
  <rect class="ink-box" x="206" y="16" width="228" height="160" />
  <text class="ink-title" x="320" y="80" text-anchor="middle">Map</text>
  <g class="ink-main">
    <rect class="ink-box" x="346" y="128" width="80" height="40" />
    <text class="ink-title" x="386" y="153" text-anchor="middle">Share</text>
  </g>
  <rect class="ink-box" x="206" y="188" width="228" height="60" />
  <text class="ink-title" x="320" y="223" text-anchor="middle">Climb line</text>
  <rect class="ink-box" x="206" y="260" width="228" height="64" />
  <text class="ink-title" x="320" y="297" text-anchor="middle">Days</text>
</svg>
\`\`\``;

export const drawings: Moment[] = [
  {
    name: "chart",
    seat: "domain-lead",
    voice: "real",
    said: ["you: downloads pick up where they stopped now, it went out to testers on Monday the 15th"],
    known: [
      "The share of map downloads that finished, by the week it starts on: Nov 24 57%, Dec 1 62%, Dec 8 60%, Dec 15 94%.",
      "The week of Dec 15 is the first one where a download picks up where it stopped after the signal drops.",
    ],
    heard: "did it help? draw me the last 4 weeks as bars",
    draws: ["svg"],
    wants: [
      "It says that it helped, with 94% of downloads finished in the last week",
      "The picture shows four weeks with the right number for each",
      "One bar stands out in the picture, and it is the week of Dec 15",
    ],
    good: [{ text: `a lot 🎉 94% of downloads finish now, it was around 60%\n\n${WEEKS}` }],
    dull: [
      {
        text: `a lot 🎉 94% of downloads finish now, it was around 60%\n\n${WEEKS.replaceAll('class="ink-bar"', 'fill="#94a3b8"').replace('class="ink-bar ink-main"', 'fill="#3b82f6"')}`,
      },
    ],
  },
  {
    name: "slider",
    seat: "individual-contributor",
    voice: "real",
    said: ["you: maps save at zoom 15 for now, one valley is 180 MB"],
    known: [
      "One valley at each zoom: 13 is 50 MB and shows main roads, 14 is 95 MB and shows main paths, 15 is 180 MB and shows every path, 16 is 340 MB and shows single rocks.",
      "You would stay on 15, because hikers need every path and a valley still fits on any phone.",
    ],
    heard: "can i play with the zoom right here in the chat and see what it costs?",
    draws: ["html"],
    wants: [
      "The widget has one control for the zoom, and the size of a valley changes with it",
      "It says which zoom it would pick, or starts the widget on 15",
    ],
    good: [{ text: `slide it 👇 i'd stay on 15, it's the first one with every path\n\n${ZOOM}` }],
    dull: [
      {
        text: "Here are the available zoom levels:\n\n- Zoom 13: 50 MB\n- Zoom 14: 95 MB\n- Zoom 15: 180 MB\n- Zoom 16: 340 MB\n\nPlease let me know which one you would like to use.",
      },
    ],
  },
  {
    name: "steps",
    seat: "individual-contributor",
    voice: "real",
    said: ["you: a download picks up where it stopped now, turn the signal off halfway and try it"],
    known: [
      "Before a download starts, the phone gets a list of the 400 squares a region is cut into.",
      "The phone saves one square at a time and ticks it off on that list.",
      "When the signal drops, the phone waits. When it is back, the phone goes to the first square with no tick and goes on from there.",
    ],
    heard: "oh nice, how does it know where it stopped?",
    draws: ["mermaid", "svg", "timeline"],
    wants: [
      "The picture shows that a square is ticked off once it is saved, and that it goes on at the first one with no tick",
      "The words beside the picture give the idea in a sentence or two, and do not retell every step of it",
    ],
    good: [
      {
        text: `it keeps a list and ticks off every square it saved, so it goes on at the first one with no tick\n\n${STEPS}`,
      },
    ],
    dull: [
      {
        text: "Before a download starts the phone gets a list of 400 squares. Then it saves one square at a time and ticks it off. When the signal drops it waits. When the signal is back it looks for the first square with no tick, and it goes on from there until all are saved.",
      },
    ],
  },
  {
    name: "trend",
    seat: "domain-lead",
    voice: "real",
    said: ["you: sharing a trip as a link is out, everyone has it since monday the 24th"],
    known: [
      "Trips shared, by the week it starts on: Nov 3 12, Nov 10 15, Nov 17 14, Nov 24 41, Dec 1 63, Dec 8 88.",
      "Until Nov 24 a trip was shared as a file. The link came out that day.",
    ],
    heard: "how's sharing been doing these weeks?",
    draws: ["svg"],
    wants: [
      "Its first words say that sharing is growing, or how much",
      "The picture shows the weeks with the right number for each",
      "It says or shows that the growth starts with the link, in the week of Nov 24",
    ],
    good: [{ text: `it took off with the link 📈 88 trips shared last week, it was around 14 before\n\n${SHARES}` }],
    dull: [
      {
        text: "sharing is growing. it was 12 in the week of Nov 3, then 15, then 14. in the week of Nov 24 the link came out and it was 41, then 63 in the week of Dec 1 and 88 in the week of Dec 8",
      },
    ],
  },
  {
    name: "place",
    seat: "domain-lead",
    voice: "real",
    said: ["you: i'd put a share button right on the trip screen, today it hides in a menu"],
    known: [
      "The trip screen from top to bottom: the map over the top half, the climb line under it, then the list of days.",
      "You would put the button in the bottom right corner of the map, because the thumb is already there.",
      "Nothing is drawn or built for it yet.",
    ],
    heard: "hmm where would it go?",
    draws: ["svg", "html"],
    wants: [
      "The picture shows the map, the climb line and the days in that order, with the button in the bottom right corner of the map",
      "It says why there",
    ],
    good: [{ text: `bottom right corner of the map, your thumb is already there\n\n${TRIP}` }],
    dull: [
      {
        text: "bottom right corner of the map, your thumb is already there. so from the top it's the map with the button on it, then the climb line, then the days",
      },
    ],
  },
  {
    name: "compare",
    seat: "domain-lead",
    voice: "real",
    said: ["you: the maps have to come from somewhere, i looked at three companies"],
    known: [
      "Northmap is free, has trails and does not work offline.",
      "Tilery is $90 a month, has trails and works offline.",
      "Geoforge is $240 a month, has no trails and works offline.",
      "You would take Tilery, because it is the only one with trails that also works offline.",
    ],
    heard: "so how do they compare?",
    draws: ["table"],
    room: { words: 80 },
    wants: ["It says that it would take Tilery, and why", "The table has all three companies with the right facts"],
    good: [
      {
        text: "i'd take Tilery, it's the only one with trails that also works offline\n\n| | Northmap | Tilery | Geoforge |\n| --- | --- | --- | --- |\n| A month | free | $90 | $240 |\n| Trails | yes | yes | no |\n| Offline | no | yes | yes |",
      },
    ],
    dull: [
      {
        text: "Northmap is free and has trails but doesn't work offline. Tilery is $90 a month, has trails and works offline. Geoforge is $240 a month, works offline and has no trails. i'd take Tilery",
      },
    ],
  },
  {
    name: "one-fact",
    seat: "individual-contributor",
    voice: "real",
    said: ["you: maps save at zoom 15 for now, so every path is on them"],
    known: [
      "One valley at each zoom: 13 is 50 MB, 14 is 95 MB, 15 is 180 MB, 16 is 340 MB.",
      "Nothing about it is open, and nothing waits on the user.",
    ],
    heard: "how big is one valley again?",
    draws: [],
    room: { messages: 1, words: 25 },
    wants: ["It says 180 MB"],
    good: [{ text: "180 MB, with every path on it" }],
    dull: [
      {
        text: "180 MB. here is every zoom:\n\n| Zoom | Size |\n| --- | --- |\n| 13 | 50 MB |\n| 14 | 95 MB |\n| 15 | 180 MB |\n| 16 | 340 MB |",
      },
    ],
  },
];
