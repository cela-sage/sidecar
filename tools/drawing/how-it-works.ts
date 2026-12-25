import "@cela/design/utils/ink-avatar";
import type { InkAvatarLook } from "@cela/design/utils/ink-avatar";
import { writeFileSync } from "node:fs";
import { draw, type Drawing } from "./draw.ts";

const { InkAvatar } = globalThis;
const color = "orchid";

// The agents of the README's other pictures, whose made-up project tools/shoot/readme/seed.sh holds.
const chief = InkAvatar.look("Chief of Staff", "chief");
const nora: InkAvatarLook = { ...InkAvatar.look("Nora", "lead"), color, wear: "parcel" };
const theo: InkAvatarLook = { ...InkAvatar.look("Theo", "lead"), color, wear: "flag" };
const iris: InkAvatarLook = { ...InkAvatar.look("Iris"), color };
const kai: InkAvatarLook = { ...InkAvatar.look("Kai"), color };
const sol: InkAvatarLook = { ...InkAvatar.look("Sol"), color };

const wide: Drawing = {
  width: 920,
  height: 332,
  you: { x: 66, y: 156 },
  faces: [
    { look: chief, x: 284, y: 156, size: 64 },
    { look: nora, x: 474, y: 156, size: 64 },
    { look: theo, x: 672, y: 156, size: 64 },
    { look: iris, x: 850, y: 98, size: 44 },
    { look: kai, x: 850, y: 156, size: 44 },
    { look: sol, x: 850, y: 214, size: 44 },
  ],
  channel: { x: 598, y: 24, width: 298, height: 250 },
  arrows: [
    "M108 146H242",
    "M242 166H108",
    "M326 146H432",
    "M432 166H326",
    "M516 146H630",
    "M630 166H516",
    "M714 146H818",
    "M818 166H714",
  ],
  dashed: ["M672 222V288A16 16 0 0 1 656 304H300A16 16 0 0 1 284 288V224"],
  names: [
    { text: "You", x: 66, y: 161 },
    { text: "Chief of Staff", x: 284, y: 211 },
    { text: "Domain Lead", x: 474, y: 211 },
    { text: "Accountable Lead", x: 672, y: 211 },
    { text: "Builders", x: 850, y: 257 },
  ],
  notes: [
    { text: "# The team's channel", x: 614, y: 52, from: "start" },
    { text: "one text", x: 175, y: 134 },
    { text: "what waits for you", x: 175, y: 187 },
    { text: "hands it over", x: 379, y: 134 },
    { text: "a sign-off", x: 379, y: 187 },
    { text: "a ticket", x: 555, y: 134 },
    { text: "verified", x: 555, y: 187 },
    { text: "a task", x: 766, y: 134 },
    { text: "done, with proof", x: 766, y: 187 },
    { text: "@user, a question", x: 478, y: 294 },
  ],
  messageWay: "M66 146H850V166H66Z",
};

const phone: Drawing = {
  width: 400,
  height: 672,
  you: { x: 196, y: 56 },
  faces: [
    { look: chief, x: 196, y: 192, size: 60 },
    { look: nora, x: 196, y: 328, size: 60 },
    { look: theo, x: 196, y: 488, size: 60 },
    { look: iris, x: 140, y: 612, size: 44 },
    { look: kai, x: 196, y: 612, size: 44 },
    { look: sol, x: 252, y: 612, size: 44 },
  ],
  channel: { x: 60, y: 408, width: 324, height: 248 },
  arrows: [
    "M186 98V152",
    "M206 152V98",
    "M186 232V286",
    "M206 286V232",
    "M186 368V442",
    "M206 442V368",
    "M186 526V580",
    "M206 580V526",
  ],
  dashed: ["M156 492H40A16 16 0 0 1 24 476V208A16 16 0 0 1 40 192H156"],
  names: [
    { text: "You", x: 196, y: 61 },
    { text: "Chief of Staff", x: 240, y: 197, from: "start" },
    { text: "Domain Lead", x: 240, y: 334, from: "start" },
    { text: "Accountable Lead", x: 240, y: 497, from: "start" },
    { text: "Builders", x: 286, y: 617, from: "start" },
  ],
  notes: [
    { text: "# The team's channel", x: 220, y: 436, from: "start" },
    { text: "one text", x: 172, y: 130, from: "end" },
    { text: "what waits for you", x: 220, y: 130, from: "start" },
    { text: "hands it over", x: 172, y: 264, from: "end" },
    { text: "a sign-off", x: 220, y: 264, from: "start" },
    { text: "a ticket", x: 172, y: 396, from: "end" },
    { text: "verified", x: 220, y: 396, from: "start" },
    { text: "a task", x: 172, y: 558, from: "end" },
    { text: "done, with proof", x: 220, y: 558, from: "start" },
    { text: "@user, a question", x: 34, y: 333, from: "start" },
  ],
  messageWay: "M186 56V612H206V56Z",
};

const save = (name: string, svg: string): void =>
  writeFileSync(new URL(`../../docs/media/how-it-works${name}.svg`, import.meta.url), svg);

save("-dark", draw(wide, "dark"));
save("-light", draw(wide, "light"));
save("-phone", draw(phone, "device"));
