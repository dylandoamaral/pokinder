import { readFileSync } from "node:fs";

import manifest from "../../public/manifest.json";

// NOTE: width and height are stored at a fixed position in the header of a PNG.
function readPngSize(path) {
  const content = readFileSync(path);
  return `${content.readUInt32BE(16)}x${content.readUInt32BE(20)}`;
}

describe("Test cases for manifest icons", () => {
  it.each(manifest.icons.filter(({ type }) => type === "image/png"))(
    "$src should exist with the declared size",
    ({ src, sizes }) => {
      expect(readPngSize(`public/${src}`)).toBe(sizes);
    },
  );

  it("favicon.ico should contain as many images as declared sizes", () => {
    const { src, sizes } = manifest.icons.find(({ type }) => type === "image/x-icon");

    expect(readFileSync(`public/${src}`).readUInt16LE(4)).toBe(sizes.split(" ").length);
  });
});
