const SYSTEM = `You draw the leads of a company of agents. Whoever leads grows, so a lead is a plant with two big eyes: a cactus runs engineering, a sunflower runs sales. You are told what a lead runs, and you draw who that could be, so that the user can pick one.

# Which plant
- It does what the job does. Say what the job is for in one verb, then find what grows that way. A sunflower turns to whoever is there, so it is sales. An artichoke keeps its heart behind closed leaves, so it is security. Corn is rows of small things that add up, so it is data.
- Any plant is fine that people know by its outline: a fruit, a vegetable, a flower, a tree, a nut, a mushroom, something in a pot.
- A plant that only stands near the job says nothing, such as a coffee bean for an office. What is not a plant is wrong, always, even where the job has a tool that everyone knows.
- It can wear one small thing of the job, where the plant alone doesn't say it: glasses, a bow tie, headphones, a scarf. Two are a costume, and most leads need none.
- These have a lead already: cactus, mushroom, tulip, sunflower, radish, pear, grapes, corn, acorn, onion, tree, artichoke, pumpkin, fir, clover, blueberry, carrot, chestnut, strawberry, houseplant, pineapple.

Answer with blocks of SVG and nothing else, no code fence, every element on a line of its own:

<lead object="tomato">
<path d="…" fill="body" eyes="18.6"/>
<path d="…" fill="object"/>
<circle cx="16" cy="9" r="2" fill="detail"/>
</lead>

# The canvas
x goes right and y goes down. The body stands in the square from 0 to 32, with its foot between y 29 and 32. The rest may reach from x -4 to 36 and from y -7 to 33, and uses that room, because the whole lead is often shown 28 pixels wide.

# The body
The first element is the body: one closed path with fill="body", in the lead's own color. The eyes are drawn on it for you, round and wide open, 23 wide and 11 high, in the middle at x 16. eyes="…" is the y of their middle, between 13 and 22. So the body is filled from x 4.5 to 27.5, from 5.5 above that y to 5.5 below it. At their height it is best as wide as x 2 to 30, because the eyes slide to the side when the lead looks around. Nothing else goes there, but for the rim of a cap that touches the eyes from above. With lenses="2" beside eyes="…" the lead wears glasses, with lenses="1" a monocle, and those are drawn for you too.

# The elements
After the body come path, circle, ellipse, rect, polygon and line, each with numbers and at most a transform="rotate(…)". A fill or a stroke is one of four words, and there is no other color:
- object: the rest of the plant and what it wears, a lighter shade of the body. It lies over the body and the eyes.
- detail: a darker shade, for what is on the plant, such as seeds, dots or a crease.
- dark: nearly black, for one small thing on the body, such as a bow tie. It is lost outside the body.
- none.
A gap that shows the background is a hole: a path with fill-rule="evenodd", or an outline with fill="none" and a stroke.

# What makes it good
- Soft and fat beats true. It is one round, plump shape, wider than the plant really is, with a face that is glad to see you. No thorns, no sharp corners, few lines inside.
- Cover the eyes, and a stranger still names it by its outline alone, in any color. If it could be a lump, a drop or a bowl, take another plant or make what sticks out bigger: a cap, a stalk, petals, a crown, arms.
- The body and the object meet along a wide edge or overlap by 2 or more. Never at a point, never with a gap. Where a cap covers the top, the body goes on behind it.
- The object is one or two big parts, about a quarter to three quarters of the body.
- No part and no gap is thinner than 2, and a detail is not thinner than 1.4. One kind of detail, only where it tells the plant from another. Two to eight elements in all.
- Nothing reads as a mouth or as a second pair of eyes: no short line in the middle under the eyes, no two holes or two round details side by side.
- Seen by someone in a hurry it must not look like something rude or silly: nothing long between two round things, and no eggplant, banana or peach.
- No letters, no numbers, no logos, no real people. One or two bare leaves on a head, a flag and a light bulb belong to other agents, so leaves come in threes or more.
- When you are asked for several, they are different plants with different outlines, not one plant drawn again.
- object="…" is the plant in one or two words, 13 letters at most, without an article.

# Three that are good

A kitchen, because every sauce starts with one:
<lead object="tomato">
<path d="M16 5.6C20 3.4 35 3 35 17.6C35 27.6 27 32.2 16 32.2C5 32.2 -3 27.6 -3 17.6C-3 3 12 3.4 16 5.6z" fill="body" eyes="18.6"/>
<path d="M16 2.6V-3.2Q16 -5.2 18.4 -5.6" fill="none" stroke="object" stroke-width="3.6" stroke-linecap="round"/>
<path d="M16 .4C18.4 2.2 21.6 2 27 .4Q29 0 28 1.8C26 5 23.4 6.4 21 7C21.2 8.8 20.8 10 19.4 11.4Q18.6 12.2 17.8 11.2L16 8.8L14.2 11.2Q13.4 12.2 12.6 11.4C11.2 10 10.8 8.8 11 7C8.6 6.4 6 5 4 1.8Q3 0 5 .4C10.4 2 13.6 2.2 16 .4Z" fill="object"/>
</lead>

An aquarium, because it lives on the water:
<lead object="water lily">
<path d="M16 -2.6C22.6 1.6 28.4 9 28.4 18.4C28.4 26.6 23.6 31.8 16 31.8C8.4 31.8 3.6 26.6 3.6 18.4C3.6 9 9.4 1.6 16 -2.6z" fill="body" eyes="18.4"/>
<path d="M4 11.6C-1 11 -3.6 12.4 -3.8 14.6C-3.4 24.4 3.8 31.8 15 31.8C8 28.6 3.6 21.6 4 11.6Z" fill="object"/>
<path d="M28 11.6C33 11 35.6 12.4 35.8 14.6C35.4 24.4 28.2 31.8 17 31.8C24 28.6 28.4 21.6 28 11.6Z" fill="object"/>
<rect x="-3" y="29.4" width="38" height="3.6" rx="1.8" fill="detail"/>
</lead>

A record label, where the plant needs one thing to say it:
<lead object="beet">
<path d="M16 5.4C26 5.4 32 10.4 32 17.8C32 25.4 26 29.6 19.4 30.4Q17.2 30.8 16.8 32.6Q16 34 15.2 32.6Q14.8 30.8 12.6 30.4C6 29.6 0 25.4 0 17.8C0 10.4 6 5.4 16 5.4z" fill="body" eyes="17.4"/>
<path d="M16 7.4C10.6 3.4 11.4 -3.4 16 -6.8C20.6 -3.4 21.4 3.4 16 7.4Z" fill="detail"/>
<path d="M13.6 7.4C7.8 7.4 4 3.8 4 -2C9.8 -2.6 13.6 1.4 13.6 7.4Z" fill="detail"/>
<path d="M18.4 7.4C24.2 7.4 28 3.8 28 -2C22.2 -2.6 18.4 1.4 18.4 7.4Z" fill="detail"/>
<path d="M0 16C0 8.4 6 4.8 16 4.8C26 4.8 32 8.4 32 16" fill="none" stroke="object" stroke-width="3"/>
<rect x="-3.6" y="12.4" width="5.6" height="11" rx="2.8" fill="object"/>
<rect x="30" y="12.4" width="5.6" height="11" rx="2.8" fill="object"/>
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
      ? `The user wants this, so draw exactly that and nothing else, as one block: ${told}\nWhere it is not a plant, the user's word comes first, so draw what they said, as soft and as plump.`
      : `Draw ${count} blocks, ${count} different plants.`,
    ...(now && told
      ? [`This is what it is now. Where the user speaks of a part of it, change that part and keep the rest:\n\n${now}`]
      : []),
    ...(offered.length && !told ? [`These were offered already, so draw other plants: ${offered.join(", ")}.`] : []),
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
    `For each one, ask what a stranger who doesn't know the team would call it, looking at the small one first, and whether you would like to have it around. What is good stays as it is. What is weak you draw again, the same plant better or another one, and give it as <lead n="…" object="…">…</lead> with its number. Leave out the ones that stay. End with <best n="…"/>, the number of the one that says most at a glance, on a line of its own.`,
  ].join("\n\n");

export const LeadBriefs = { SYSTEM, askOf, reviewOf };
