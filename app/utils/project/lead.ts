import { GivenNames } from "~~/shared/utils/conversation/given-name";
import { faceColorOf } from "~/utils/face";

const colorOf = (name: string): string => faceColorOf({ name, role: "DL" });

// Leads sit side by side on the chart, so a new one takes a colour no other has while one is left.
const pick = (taken: string[]): string => {
  const free = GivenNames.free(new Set(taken.map((one) => one.toLowerCase())));
  const colors = new Set(taken.map(colorOf));
  const fresh = free.filter((one) => !colors.has(colorOf(one)));
  const pool = fresh.length ? fresh : free;
  return pool[Math.floor(Math.random() * pool.length)] ?? "";
};

export const LeadNames = { pick };
