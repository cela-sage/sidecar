const WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

export const numberWord = (count: number): string => WORDS[count] ?? String(count);
