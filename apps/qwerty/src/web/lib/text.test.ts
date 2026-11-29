import { expect, test } from "bun:test";
import { sentences } from "./text.ts";

test("sentences end at a stop before a capital, and join back into the text", () => {
  const text = 'The octopus has three hearts. Its blood is blue! Why? "Copper," says one study.';
  expect(sentences(text)).toEqual([
    "The octopus has three hearts. ",
    "Its blood is blue! ",
    "Why? ",
    '"Copper," says one study.',
  ]);
  expect(sentences(text).join("")).toBe(text);
});

test("initials and abbreviations end no sentence", () => {
  expect(sentences("J. R. R. Tolkien was born c. 1892 in St. Louis. He was not.")).toEqual([
    "J. R. R. Tolkien was born c. 1892 in St. Louis. ",
    "He was not.",
  ]);
});

test('"U.S." before a capital ends a sentence, as it mostly does in a lead', () => {
  expect(sentences("It is in New York, U.S. Designed by Johnson, it opened in 1984.")).toEqual([
    "It is in New York, U.S. ",
    "Designed by Johnson, it opened in 1984.",
  ]);
});

test("a hook is one sentence, its question mark inside", () => {
  expect(sentences("Did you know that ... the ink is a decoy?")).toEqual([
    "Did you know that ... the ink is a decoy?",
  ]);
});
