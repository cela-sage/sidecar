import "@cela/design/utils/ink-avatar";
import type { InkAvatarLook } from "@cela/design/utils/ink-avatar";
import { zipWith } from "es-toolkit";
import { writeFileSync } from "node:fs";
import { draw, type Drawing } from "./draw.ts";
import type { Message, Place, Said } from "./message.ts";

const { InkAvatar } = globalThis;
const color = "orchid";
const logo = "#2E8B57";

// The agents of the README's other pictures, whose made-up project tools/shoot/readme/seed.sh holds.
const juno: InkAvatarLook = { ...InkAvatar.look("Juno", "project"), color: logo };
const nora: InkAvatarLook = { ...InkAvatar.look("Nora", "lead"), color, eyes: "round", wear: "mushroom" };
const theo: InkAvatarLook = { ...InkAvatar.look("Theo", "lead"), color, wear: "flag" };
const iris: InkAvatarLook = { ...InkAvatar.look("Iris"), color };
const kai: InkAvatarLook = { ...InkAvatar.look("Kai"), color };
const sol: InkAvatarLook = { ...InkAvatar.look("Sol"), color };

// In the order they are said, each as wide as Geist sets it at 14px.
const SAID: Said[] = [
  { text: "one text", width: 54, by: "you" },
  { text: "hands it over", width: 84, by: "lead" },
  { text: "a ticket", width: 49, by: "team" },
  { text: "a task", width: 41, by: "team" },
  { text: "done, with proof", width: 106, by: "team" },
  { text: "verified", width: 49, by: "team" },
  { text: "a sign-off", width: 63, by: "team" },
  { text: "what waits for you", width: 120, by: "lead" },
];

const placed = (places: Place[]): Message[] => zipWith(SAID, places, (said, place) => ({ ...said, ...place }));

const wide: Drawing = {
  width: 936,
  height: 332,
  you: { x: 66, y: 156 },
  logo,
  faces: [
    { look: juno, x: 284, y: 156, size: 64 },
    { look: nora, x: 474, y: 156, size: 64 },
    { look: theo, x: 672, y: 156, size: 64 },
    { look: iris, x: 866, y: 98, size: 44 },
    { look: kai, x: 866, y: 156, size: 44 },
    { look: sol, x: 866, y: 214, size: 44 },
  ],
  channel: { x: 598, y: 24, width: 314, height: 250 },
  messages: placed([
    { way: "M108 146H242", x: 175, y: 134 },
    { way: "M326 146H432", x: 379, y: 134 },
    { way: "M516 146H630", x: 555, y: 134 },
    { way: "M714 146H834", x: 774, y: 134 },
    { way: "M834 166H714", x: 774, y: 187 },
    { way: "M630 166H516", x: 555, y: 187 },
    { way: "M432 166H326", x: 379, y: 187 },
    { way: "M242 166H108", x: 175, y: 187 },
  ]),
  dashed: ["M672 222V288A16 16 0 0 1 656 304H300A16 16 0 0 1 284 288V224"],
  names: [
    { text: "You", x: 66, y: 161 },
    { text: "Project Lead", x: 284, y: 211 },
    { text: "Domain Lead", x: 474, y: 211 },
    { text: "Accountable Lead", x: 672, y: 211 },
    { text: "Builders", x: 866, y: 257 },
  ],
  notes: [
    { text: "# The team's channel", x: 614, y: 52, from: "start" },
    { text: "@user, a question", x: 478, y: 294 },
  ],
};

const phone: Drawing = {
  width: 400,
  height: 672,
  you: { x: 196, y: 56 },
  logo,
  faces: [
    { look: juno, x: 196, y: 192, size: 60 },
    { look: nora, x: 196, y: 328, size: 60 },
    { look: theo, x: 196, y: 488, size: 60 },
    { look: iris, x: 140, y: 612, size: 44 },
    { look: kai, x: 196, y: 612, size: 44 },
    { look: sol, x: 252, y: 612, size: 44 },
  ],
  channel: { x: 60, y: 408, width: 324, height: 248 },
  messages: placed([
    { way: "M186 98V146", x: 172, y: 130, from: "end" },
    { way: "M186 232V286", x: 172, y: 264, from: "end" },
    { way: "M186 368V442", x: 172, y: 396, from: "end" },
    { way: "M186 526V580", x: 172, y: 558, from: "end" },
    { way: "M206 580V526", x: 220, y: 558, from: "start" },
    { way: "M206 442V368", x: 220, y: 396, from: "start" },
    { way: "M206 286V232", x: 220, y: 264, from: "start" },
    { way: "M206 146V98", x: 220, y: 130, from: "start" },
  ]),
  dashed: ["M156 492H40A16 16 0 0 1 24 476V208A16 16 0 0 1 40 192H156"],
  names: [
    { text: "You", x: 196, y: 61 },
    { text: "Project Lead", x: 240, y: 197, from: "start" },
    { text: "Domain Lead", x: 240, y: 334, from: "start" },
    { text: "Accountable Lead", x: 240, y: 497, from: "start" },
    { text: "Builders", x: 286, y: 617, from: "start" },
  ],
  notes: [
    { text: "# The team's channel", x: 220, y: 436, from: "start" },
    { text: "@user, a question", x: 34, y: 333, from: "start" },
  ],
};

const save = (name: string, svg: string): void =>
  writeFileSync(new URL(`../../docs/media/how-it-works${name}.svg`, import.meta.url), svg);

save("-dark", draw(wide, "dark"));
save("-light", draw(wide, "light"));
save("-phone", draw(phone, "device"));
