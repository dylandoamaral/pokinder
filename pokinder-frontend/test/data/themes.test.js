import { themes } from "../../src/data/themes";

import { balls, icons } from "../../src/asset";

describe("Test cases for themes", () => {
  it.each(themes)("%s should have a ball and an icon", (theme) => {
    expect(balls[theme]).toBeDefined();
    expect(icons[theme]).toBeDefined();
  });
});
