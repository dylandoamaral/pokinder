import { buildRows } from "../../../../src/page/Explore/Reference/rows";

describe("Test cases for buildRows function", () => {
  it("Each family should have a title then as many rows as needed", () => {
    const counts = [
      { reference_family_name: "Nintendo", count: 5 },
      { reference_family_name: "Sega", count: 2 },
    ];

    expect(buildRows(counts, 2)).toEqual([
      { title: "Nintendo", startIndex: 0, amount: 0 },
      { startIndex: 0, amount: 2 },
      { startIndex: 2, amount: 2 },
      { startIndex: 4, amount: 1 },
      { title: "Sega", startIndex: 5, amount: 0 },
      { startIndex: 5, amount: 2 },
    ]);
  });

  it("There should be no row without family", () => {
    expect(buildRows([], 4)).toEqual([]);
  });
});
