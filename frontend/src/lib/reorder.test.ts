import { describe, expect, it } from "vitest";
import { makeTask } from "@/test/factories";
import { moveWithin, positionsFor, positionsOf } from "./reorder";

describe("moveWithin", () => {
  it("moves a task within the whole list", () => {
    expect(moveWithin([1, 2, 3], [1, 2, 3], 0, 2)).toEqual([2, 3, 1]);
    expect(moveWithin([1, 2, 3], [1, 2, 3], 2, 1)).toEqual([1, 3, 2]);
  });

  it("keeps hidden tasks in their places while visible ones move", () => {
    expect(moveWithin([1, 2, 3, 4, 5], [2, 4, 5], 2, 0)).toEqual([
      1, 5, 3, 2, 4,
    ]);
  });

  it("returns the same order for a move to the same place or out of range", () => {
    const all = [1, 2, 3];

    expect(moveWithin(all, all, 1, 1)).toEqual(all);
    expect(moveWithin(all, all, -1, 0)).toEqual(all);
    expect(moveWithin(all, all, 0, 3)).toEqual(all);
    expect(moveWithin(all, all, 0, 3)).not.toBe(all);
  });
});

describe("positionsFor", () => {
  it("numbers each task's place in the given order, as the API will store it", () => {
    expect(positionsFor([2, 1, 3])).toEqual(
      new Map([
        [2, 0],
        [1, 1],
        [3, 2],
      ]),
    );
  });
});

describe("positionsOf", () => {
  it("reads each task's current place in the user's order", () => {
    const tasks = [
      makeTask({ id: 1, position: 5 }),
      makeTask({ id: 2, position: 9 }),
    ];

    expect(positionsOf(tasks)).toEqual(
      new Map([
        [1, 5],
        [2, 9],
      ]),
    );
  });
});
