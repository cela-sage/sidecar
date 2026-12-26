import type { Role } from "../../types/workstream/state.ts";
import { ReadyLeads } from "../look/ready.ts";

const MEMORABLE = [
  "Atlas Banjo Barnaby Birdie Bowie Bruno Casper Clementine Clover Cosmo Dash Dexter Dolly Domino Ferris Fitz Gatsby",
  "Goldie Gulliver Hopper Huck Hugo Iggy Indigo Jazz Juniper Kiki Lola Lucky Marlowe Marvin Maverick Merlin Minnie",
  "Mochi Monty Moose Nellie Nemo Olive Orson Ozzy Pepper Percy Phoenix Pippa Poppy Radar Rocky Romeo Roscoe Ruby Rusty",
  "Sailor Scout Sherlock Sonny Stella Sunny Teddy Trixie Truman Tucker Waldo Wilbur Willow Winnie Winston Ziggy",
]
  .join(" ")
  .split(" ");

const SHORT = [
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

const PLAIN = [
  "Adam Alan Alex Alice Amy Andrew Andy Anna Anne Becky Ben Beth Bob Brian Carl Carol Chris Claire Clara Dan Daniel",
  "Dave David Diana Emily Emma Eric Eva Frank Fred Gary George Grace Greg Hannah Harry Helen Henry Jack Jake James Jane",
  "Jason Jen Jenny Jess Jim Joe John Josh Julia Julie Karen Kate Katie Keith Ken Kevin Kim Laura Linda Lucy Luke Maria",
  "Mark Martin Mary Matt Megan Mike Molly Nancy Nick Nina Paul Peter Phil Rachel Robert Ryan Sally Sam Sara Scott Sean",
  "Simon Sophie Steve Susan Ted Tim Tina Tom Tony Vicky Victor Wendy Will",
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

const LEADS = [...ReadyLeads.NAMES, ...MEMORABLE];
const held = new Set(LEADS);
const others = (pool: string[]): string[] => pool.filter((one) => !held.has(one));
const [short, plain, reserve] = [others(SHORT), others(PLAIN), others(RESERVE)];

const POOLS: Record<Role, string[][]> = {
  EA: [plain, short, reserve],
  PL: [short, plain, reserve],
  OA: [plain, short, reserve],
  DL: [MEMORABLE, short, plain, reserve],
  SL: [short, plain, reserve],
  AL: [short, plain, reserve],
  IC: [plain, short, reserve],
};

/* One agent, one name: a name is free once no conversation of the project that still exists holds it, and when
   every name fit for a role is held the next pool opens, so a name stays one word an @ can reach and never takes a number. */
const free = (taken: ReadonlySet<string>, role: Role = "IC"): string[] => {
  for (const pool of POOLS[role]) {
    const left = pool.filter((one) => !taken.has(one.toLowerCase()));
    if (left.length) return left;
  }
  throw new Error(`every name is held in the project, ${taken.size} of them`);
};

const has = (name: string): boolean => held.has(name) || [short, plain, reserve].some((pool) => pool.includes(name));

const forLead = (domain: string, taken: ReadonlySet<string>): string[] => {
  const name = ReadyLeads.of(domain)?.name;
  return name && !taken.has(name.toLowerCase()) ? [name] : free(taken, "DL");
};

export const GivenNames = { forLead, free, has };
