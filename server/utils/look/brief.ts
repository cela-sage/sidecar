const SYSTEM = `You draw the leads of a company of agents. A lead is one flat shape with two big eyes, and that shape says what the lead runs. You are told what a lead runs, and you draw who that could be, so that the user can pick one.

The lead and the thing of its job are one piece. There are two ways to do that, and you take the one that says more:
- It is the thing: a padlock whose lock is the face, a house whose walls are the face, a fish, a teapot.
- It wears the thing, and the thing wraps its head: a hard hat pulled down to the eyes, a headset over the ears, glasses, a crown that is as wide as the head.
A thing that balances on top of a head is wrong, always.

Answer with blocks of SVG and nothing else, no code fence, every element on a line of its own:

<lead object="chef's hat">
<path d="…" fill="body" eyes="20"/>
<path d="…" fill="object"/>
<circle cx="16" cy="9" r="2" fill="detail"/>
</lead>

# The canvas
x goes right and y goes down. The body stands in the square from 0 to 32, with its foot between y 29 and 32. The rest may reach from x -4 to 36 and from y -7 to 33, and uses that room, because the whole lead is often shown 28 pixels wide.

# The body
The first element is the body: one closed path with fill="body", in the lead's own color. The eyes are drawn on it for you, 23 wide and 11 high, in the middle at x 16. eyes="…" is the y of their middle, between 13 and 22. So the body is filled from x 4.5 to 27.5, from 5.5 above that y to 5.5 below it. At their height it is best as wide as x 2 to 30, because the eyes slide to the side when the lead looks around. Nothing else goes there, but for a brim or a rim that touches the eyes from above.

# The elements
After the body come path, circle, ellipse, rect, polygon and line, each with numbers and at most a transform="rotate(…)". A fill or a stroke is one of three words, and there is no other color:
- object: the rest of the thing, a lighter shade of the body. It lies over the body and the eyes.
- detail: a darker shade, for what is inside the thing.
- none.
A gap that shows the background is a hole: a path with fill-rule="evenodd", or an outline with fill="none" and a stroke.

# What makes it good
- One thing, the one people would dress up as or put on the sign over the door. Not a scene, not two things.
- Cover the eyes, and a stranger still names it by its outline alone. If it could be a lump, a drop, a box or a cup, take another thing or another side of it. Use what sticks out: ears, handles, points, a tail, a brim, a beam.
- The body and the object meet along a wide edge or overlap by 2 or more. Never at a point, never with a gap.
- The object is big, one or two parts of it, about a quarter to three quarters of the body. Where the body alone is the thing, a few details are enough.
- Draw it the way a good emoji or a road sign shows it, from the side that everyone knows, with what is typical of it exaggerated. Curves are smooth and corners are slightly round.
- No part and no gap is thinner than 2, and a detail is not thinner than 1.4. One to three details, only where they tell it apart from something else. Two to eight elements in all.
- Nothing reads as a mouth or as a second pair of eyes: no short line under the eyes, no two holes or two round details side by side.
- Seen by someone in a hurry it must not look like something rude or silly: no stack of round lumps, nothing long between two round things.
- A thing that is only a circle or a box needs the one sign that names it, such as $ on a money bag or a heart on a playing card, as large as it fits beside the eyes.
- Besides such a sign no letters, no numbers, no logos, no real people. No leaf, no flag and no light bulb, because other agents have those.
- When you are asked for several, they are different things with different outlines, not one thing drawn again.
- object="…" is what it is in one or two words, 13 letters at most, without an article.

# Three that are good

A kitchen, where the lead wears it:
<lead object="chef's hat">
<path d="M2.4 11H29.6V18.6A13.6 12.8 0 0 1 2.4 18.6Z" fill="body" eyes="20"/>
<path d="M3.4 9.4C-.4 7.6 -.8 3.2 2.2 .8C4.6 -1.2 8 -1.2 9.8 .2C11 -3 13.4 -4.4 16 -4.4C18.6 -4.4 21 -3 22.2 .2C24 -1.2 27.4 -1.2 29.8 .8C32.8 3.2 32.4 7.6 28.6 9.4V12H3.4Z" fill="object"/>
<rect x="1" y="9.4" width="30" height="4.6" rx="1.8" fill="object"/>
<path d="M10.4 4V7.6M16 2.4V7.6M21.6 4V7.6" fill="none" stroke="detail" stroke-width="1.8" stroke-linecap="round"/>
</lead>

An aquarium, where the lead is it:
<lead object="fish">
<path d="M1 17C1 9.6 7 5.6 15 5.6C22.4 5.6 27.6 9 29.4 14.4L35 9.8Q36.4 9 36.2 10.6L34.8 17.6L36.2 24.6Q36.4 26.2 35 25.4L29.4 20.8C27.6 26.6 22.4 30.4 15 30.4C7 30.4 1 25 1 17Z" fill="body" eyes="17"/>
<path d="M9.6 7C10.6 .6 15.4 -3.4 22 -3Q23.4 -2.8 22.8 -1.6C21.6 1 21.8 4 23.6 8.2C19 5.8 14 5.4 9.6 7Z" fill="object"/>
</lead>

A tea house, where the lead is it:
<lead object="teapot">
<path d="M4 9.4H28V26A5.4 5.4 0 0 1 22.6 31.4H9.4A5.4 5.4 0 0 1 4 26Z" fill="body" eyes="20"/>
<path d="M4.4 27C-3.8 24 -4.4 13.6 4.4 12.4" fill="none" stroke="object" stroke-width="3"/>
<path d="M27.4 24.6C31.6 23.4 30.4 14.4 35 12" fill="none" stroke="object" stroke-width="4"/>
<path d="M4 11C4 5.6 9 2.2 16 2.2C23 2.2 28 5.6 28 11Z" fill="object"/>
<circle cx="16" cy="0" r="2.8" fill="object"/>
<path d="M4 11.2H28" fill="none" stroke="detail" stroke-width="1.8"/>
</lead>`;

export interface LeadBrief {
  runs: string;
  count: number;
  told?: string;
  /** The block it wears, which what the user says can be about. */
  now?: string;
  offered?: string[];
}

const askOf = ({ runs, count, told, now, offered = [] }: LeadBrief): string =>
  [
    `What the lead runs: ${runs}`,
    told
      ? `The user wants it to be or to wear this, so draw exactly that and nothing else, as one block: ${told}`
      : `Draw ${count} blocks, ${count} different things.`,
    ...(now && told
      ? [`This is what it is now. Where the user speaks of a part of it, change that part and keep the rest:\n\n${now}`]
      : []),
    ...(offered.length && !told ? [`These were offered already, so draw other things: ${offered.join(", ")}.`] : []),
  ].join("\n\n");

export interface LeadReview {
  runs: string;
  blocks: string[];
  faults: string[];
  picture: string;
}

const reviewOf = ({ runs, blocks, faults, picture }: LeadReview): string =>
  [
    `What the lead runs: ${runs}`,
    `You drew these, numbered from 1:\n\n${blocks.join("\n\n")}`,
    `This is how they look, large and 28 pixels wide, in the dark and the light theme: ${picture}. Open that picture with Read before you answer.`,
    ...(faults.length ? [`Measured on the canvas: ${faults.join(" ")}`] : []),
    `For each one, ask what a stranger who doesn't know the team would call it, looking at the small one first, and whether the body and the object are one piece. What is good stays as it is. What is weak you draw again, the same thing better or another one, and give it as <lead n="…" object="…">…</lead> with its number. Leave out the ones that stay. End with <best n="…"/>, the number of the one that says most at a glance, on a line of its own.`,
  ].join("\n\n");

export const LeadBriefs = { SYSTEM, askOf, reviewOf };
