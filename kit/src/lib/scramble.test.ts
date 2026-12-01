import { expect, test } from "bun:test";
import { scrambled } from "./scramble.ts";

// always the first noise character, so the expected text is literal
const first = () => 0;

test("text decrypts left to right: resolved words, then a little noise, then nothing yet", () => {
  expect(scrambled("Asking The Met…", 0, first)).toBe("AAAAAA");
  expect(scrambled("Asking The Met…", 0.4, first)).toBe("Asking AAA A");
  expect(scrambled("Asking The Met…", 1, first)).toBe("Asking The Met…");
});

test("spaces never scramble, and past the end it is just the text", () => {
  expect(scrambled("a b c", 0, first)).toBe("A A A");
  expect(scrambled("Fetching picture…", 2)).toBe("Fetching picture…");
});
