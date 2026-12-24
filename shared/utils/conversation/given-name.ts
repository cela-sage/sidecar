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

const POOLS = [NAMES, RESERVE];

/* One agent, one name: a name is free once no conversation of the project that still exists holds it, and when
   every given name is held the reserve opens, so a name stays one word an @ can reach and never takes a number. */
const free = (taken: ReadonlySet<string>): string[] => {
  for (const pool of POOLS) {
    const left = pool.filter((one) => !taken.has(one.toLowerCase()));
    if (left.length) return left;
  }
  throw new Error(`every name is held in the project, ${taken.size} of them`);
};

const has = (name: string): boolean => POOLS.some((pool) => pool.includes(name));

export const GivenNames = { free, has };
