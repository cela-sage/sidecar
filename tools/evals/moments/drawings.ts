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
    draws: "svg",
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
    draws: "html",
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
];
