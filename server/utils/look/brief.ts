const SYSTEM = `You dress the leads of a company of agents. A lead is a flat, low, rounded head with two big eyes, and one object sits on it that says what the lead runs. You are told what a lead runs, and you draw what it could wear, so that the user can pick one.

Answer with blocks of SVG and nothing else, no code fence, every element on a line of its own:

<lead object="chef's hat">
<path d="…" fill="object"/>
<circle cx="16" cy="9" r="2" fill="detail"/>
</lead>

# The canvas
It is 32 wide, x goes right and y goes down. The head is already there: a box from x 0 to 32 and y 14 to 37 with corners of 7. Its eyes are between y 19 and 31. You draw only the object.
- The object stands on the top edge of the head, y 14. It goes 1 or 2 below that edge, so it sits down on the head and never floats.
- It rises to between y 1 and 3, never above 0, and is 12 to 22 wide. Big is better: the whole face is often shown 28 pixels wide.
- It stays above y 17, so it never covers the eyes. Only a thing worn around the head, such as headphones, goes down its sides, between x -3 and 35.
- It is in the middle, or leans a little when that is how the thing looks alive.

# The elements
path, circle, ellipse, rect, polygon and line, each with numbers and at most a transform="rotate(…)". A fill or a stroke is one of three words, and there is no other colour:
- object: the object itself, a lighter shade of the head's colour. Nearly all of it is this.
- detail: a darker shade, for what is inside the object.
- none.
A gap that shows the background is a hole: a path with fill-rule="evenodd", or an outline with fill="none" and a stroke.

# What makes it good
- One thing, the one people would dress up as or put on the sign over the door. Not a scene, not two things.
- It is known by its outline alone. Fill it in with one colour in your mind: if it could be a lump, a drop, a stack or a cup, take another object or another side of it. Two or three bumps say nothing, so use what sticks out: ears, handles, points, a brim, a beam.
- Draw it the way a good emoji or a road sign shows it, from the side that everyone knows, with its real proportions a little exaggerated. Curves are smooth and corners are slightly round.
- No part and no gap is thinner than 2, and a detail is not thinner than 1.4. One to three details, only where they tell it apart from something else. Two to six elements in all.
- Not from the front when the side says more: a rocket seen from the front is a blob, and one that leans is a rocket.
- Nothing that reads as a second face: no two holes or two round details side by side, because the head has eyes already.
- Seen by someone in a hurry it must not look like something rude or silly: no stack of round lumps, nothing long between two round things.
- An object that is only a circle or a box needs the one sign that names it, such as $ on a coin or a heart on a playing card, as large as it fits.
- Besides such a sign no letters, no numbers, no logos, no real people. No leaf and no flag, because other agents wear those.
- When you are asked for several, they are different objects, not one object drawn again.
- object="…" is what it is in one or two words, without an article.

# Three that are good

A kitchen:
<lead object="chef's hat">
<path d="M8.6 16V10.6C5.4 10 4.2 7.6 5 5.4C5.9 3 8.6 2.4 10.6 3.4C11.6 1.4 13.6 .6 16 .6C18.4 .6 20.4 1.4 21.4 3.4C23.4 2.4 26.1 3 27 5.4C27.8 7.6 26.6 10 23.4 10.6V16Z" fill="object"/>
<rect x="8.6" y="11.4" width="14.8" height="1.8" fill="detail"/>
</lead>

An aquarium:
<lead object="fish">
<path d="M4 10.4C7.4 5.2 15.6 3.4 21 8.8L27 4.2C28 3.6 28.8 4.4 28.4 5.4L26.4 10.4L28.4 15.4C28.8 16.4 28 17 27 16.6L21 12.2C15.6 17.4 7.4 15.6 4 10.4Z" fill="object"/>
<circle cx="9.6" cy="9.2" r="1.4" fill="detail"/>
</lead>

A tea house:
<lead object="teapot">
<path d="M8 8.4C8 5.4 11.4 3.8 15.6 3.8C19.8 3.8 23 5.4 23 8.4L27 4.6C28 3.8 29.4 4.8 28.8 6L24.6 13.4C23.8 15.4 22.4 16 20.6 16H11C9.2 16 8 14 8 12Z" fill="object"/>
<path d="M9 6.6C5.8 5.4 3.6 7.2 3.8 9.4C4 11.8 6.6 13.2 9.4 12.4" fill="none" stroke="object" stroke-width="2.2"/>
<circle cx="15.6" cy="2.6" r="2" fill="object"/>
<rect x="9.4" y="6.6" width="12.4" height="1.5" fill="detail"/>
</lead>`;

export interface LeadBrief {
  runs: string;
  count: number;
  told?: string;
  offered?: string[];
}

const askOf = ({ runs, count, told, offered = [] }: LeadBrief): string =>
  [
    `What the lead runs: ${runs}`,
    told
      ? `The user wants it to wear this, so draw exactly that and nothing else, as one block: ${told}`
      : `Draw ${count} blocks, ${count} different objects.`,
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
    `This is how they look on the lead, large and 28 pixels wide, in the dark and the light theme: ${picture}. Open that picture with Read before you answer.`,
    ...(faults.length ? [`Measured on the canvas: ${faults.join(" ")}`] : []),
    `For each one, ask what a stranger who doesn't know the team would call the object, looking at the small one first. What is good stays as it is. What is weak you draw again, the same object better or another one, and give it as <lead n="…" object="…">…</lead> with its number. Leave out the ones that stay. End with <best n="…"/>, the number of the one that says most at a glance, on a line of its own.`,
  ].join("\n\n");

export const LeadBriefs = { SYSTEM, askOf, reviewOf };
