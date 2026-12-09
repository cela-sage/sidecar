import { homedir } from "node:os";
import { join } from "node:path";
import { randomInt } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { parseArgs } from "node:util";
import z from "zod";

const Face = z.object({
  key: z.string(),
  project: z.string(),
  name: z.string(),
  icon: z.number(),
  removed: z.boolean().default(false),
});
type Face = z.infer<typeof Face>;
const Row = z.object({ key: z.string(), value: z.string() });
const Conversations = z.array(z.object({ key: z.string() }));

const { values } = parseArgs({
  options: {
    home: { type: "string" },
    server: { type: "string" },
    dry: { type: "boolean", default: false },
  },
});

const config = process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");
const home = values.home ?? join(config, "sidecar");
const server = (values.server ?? process.env.SIDECAR_URL ?? "http://localhost:4747").replace(/\/$/, "");

const NAMES = [
  "Abe Ada Ajay Alba Alix Alma Amos Ana Anya Ari Arlo Asa Ash Ava Bea Ben Blair Bo Bram Bruno Cai Cal Cass",
  "Cleo Cora Dag Dani Dara Dax Del Dev Dina Dov Eda Edie Eli Elio Ella Elsa Emil Ena Enzo Esme Eva Evan Ezio",
  "Ezra Fay Fen Fern Finn Flo Gael Gia Gil Gus Gwen Hal Hana Hani Hugo Ida Idris Ilse Ilya Ines Ira Iris Isla",
  "Ivo Ivy Jada Jago Jan Jem Jia Jo Joss Jude Jules Juno Kai Kaz Kira Kit Kofi Lani Lars Lea Leif Lena Leo Lia",
  "Lila Lino Lior Liv Lou Luca Lux Mads Mae Mara Max Mila Milo Mina Mira Nadia Nate Nell Neve Nia Nico Nils",
  "Nina Noa Noor Odile Ola Oli Omar Ona Oona Orla Oscar Otto Pavel Pax Pia Pip Quin Raf Ray Remy Ren Rhea Rina",
  "Rio Rosa Rue Ruth Sam Sana Saul Sela Sid Sol Suki Taj Tal Tam Tara Teo Tess Thea Tia Tilda Toby Tomas Tove",
  "Uma Una Uri Vali Vera Vic Vida Wim Wren Xan Yan Yara Yuki Yves Zara Zeno Zev Zia Zoe",
]
  .join(" ")
  .split(" ");
const RESERVE = [
  "Abel Adah Aiko Akira Alda Alfie Amara Amir Anders Anika Anton April Arden Aria Arne Aron Aster Astrid Aura",
  "Axel Azra Basil Bastian Bela Beni Bettina Birk Bjorn Bodhi Bria Brin Bryn Calix Calla Carmen Caspar Cato",
  "Cecil Celia Cyra Cyrus Dante Darian Dario Daya Dena Derya Dido Dilan Dora Dorian Duncan Edda Edgar Edwin Efe",
  "Egon Elan Elif Elke Elon Emre Enya Erik Esra Etta Ewan Fabio Faye Felix Femi Fiona Freya Frida Galen Gemma",
  "Gerda Gideon Greta Gunnar Hanne Hattie Hazel Heidi Helga Henrik Hilde Holly Hope Ian Ilka Imke Inga Ingo",
  "Ione Irma Isak Iva Ivan Jael Jaro Jasper Jens Joel Jona Jonah Jora Juna Kalle Kamal Karin Kasimir Kenji Keya",
  "Kian Kiri Klara Knut Koa Lana Lark Laszlo Leda Leni Levi Liam Lile Linus Lisa Livia Loa Lotta Luna Lyra",
  "Maeve Magnus Maia Malik Malin Mani Marek Margo Marit Mateo Maya Mika Miro Moana Moss Naia Nalu Nero Nika",
  "Nilo Noel Nora Nova Oda Odin Olga Olin Omri Onni Orin Osa Owen Paz Penn Petra Piet Priya Quinn Radu Rafa",
  "Reza Rika Riva Roan Romy Ronja Roya Rune Sage Sami Sander Sari Selma Senna Silas Sima Siri Stig Suri Svea",
  "Tali Tamsin Tano Tarik Tea Theo Tiko Timo Tine Tova Ulf Ulla Uriel Ursa Valo Vanya Vesna Viggo Vito Wanda",
  "Wilma Yael Yana Yoko Yuri Zadie Zain Zelda Zita",
]
  .join(" ")
  .split(" ");

const NUMBERED = /\d/;

const freeName = (held: Set<string>): string => {
  for (const pool of [NAMES, RESERVE]) {
    const free = pool.filter((one) => !held.has(one.toLowerCase()));
    const picked = free[randomInt(free.length || 1)];
    if (picked) return picked;
  }
  throw new Error(`every name is held, ${held.size} of them`);
};

const living = new Set(Conversations.parse(await (await fetch(`${server}/api/sessions`)).json()).map((one) => one.key));
const db = new DatabaseSync(join(home, "sidecar.db"));
const faces = z
  .array(Row)
  .parse(db.prepare("select key, value from documents where kind = 'face'").all())
  .map((row) => Face.parse(JSON.parse(row.value)));

const gone = faces.filter((one) => !one.removed && !living.has(one.key));
const kept = faces.filter((one) => !one.removed && living.has(one.key));
const renamed: Face[] = [];
for (const face of kept.filter((one) => NUMBERED.test(one.name))) {
  const held = new Set(
    [...kept.filter((one) => !NUMBERED.test(one.name)), ...renamed]
      .filter((one) => one.project === face.project)
      .map((one) => one.name.toLowerCase()),
  );
  renamed.push({ ...face, name: freeName(held) });
}

console.log(`${faces.length} faces, ${living.size} conversations listed by ${server}`);
console.log(`${gone.length} faces whose conversation is gone are marked removed, which frees their names`);
for (const face of renamed) {
  const was = kept.find((one) => one.key === face.key)?.name;
  console.log(`  ${face.key}  ${face.project}  ${was} -> ${face.name}`);
}
console.log(`${renamed.length} live agents with a number are renamed`);

if (!values.dry) {
  const write = db.prepare("update documents set value = ?, at = ? where kind = 'face' and key = ?");
  db.exec("begin");
  for (const face of gone) write.run(JSON.stringify({ ...face, removed: true }), Date.now(), face.key);
  for (const face of renamed) write.run(JSON.stringify(face), Date.now(), face.key);
  db.exec("commit");
  console.log("written");
}
