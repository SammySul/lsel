import { expect, test } from "bun:test";
import type { Source } from "../shared/types.ts";
import { deal } from "./shuffle.ts";

const posts: { id: number; source: Source }[] = [
  { id: 1, source: "wikipedia" },
  { id: 2, source: "wikipedia" },
  { id: 3, source: "wikipedia" },
  { id: 4, source: "commons" },
  { id: 5, source: "met" },
  { id: 6, source: "aic" },
  { id: 7, source: "nasa" },
];
const sourceOf = (id: number) => {
  const s = posts.find((p) => p.id === id)?.source;
  return s === "met" || s === "aic" ? "museum" : s;
};

test("sources take turns, the museums sharing one, and a source that runs out drops out", () => {
  expect(deal(posts, "abcdefgh").map(sourceOf)).toEqual([
    "wikipedia",
    "commons",
    "museum",
    "nasa",
    "wikipedia",
    "museum",
    "wikipedia",
  ]);
});

test("every post comes exactly once", () => {
  expect(deal(posts, "abcdefgh").toSorted((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7]);
});

// pinned: a change here reshuffles every reader's feed, repeating what they saw
test("a seed always deals the same order, and another seed another", () => {
  expect(deal(posts, "abcdefgh")).toEqual(deal(posts, "abcdefgh"));
  expect(deal(posts, "abcdefgh")).toEqual([2, 4, 5, 7, 1, 6, 3]);
  expect(deal(posts, "zyxwvuts")).toEqual([2, 4, 5, 7, 3, 6, 1]);
});

test("Cleveland takes the museums' turn and the Earth Observatory NASA's, so no new turn moves a reader's place", () => {
  const turnOf = (s: Source) =>
    s === "met" || s === "aic" || s === "cma" ? "museum" : s === "earth" ? "nasa" : s;
  const mixed: { id: number; source: Source }[] = [
    { id: 1, source: "wikipedia" },
    { id: 2, source: "cma" },
    { id: 3, source: "earth" },
    { id: 4, source: "aic" },
    { id: 5, source: "nasa" },
  ];
  expect(
    deal(mixed, "abcdefgh").map((id) => turnOf(mixed.find((p) => p.id === id)?.source ?? "met")),
  ).toEqual(["wikipedia", "museum", "nasa", "museum", "nasa"]);
});
