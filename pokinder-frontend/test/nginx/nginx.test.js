import { readFileSync } from "node:fs";

// NOTE: index.js renders the application when imported, so its routes are read from the source.
function readRoutes() {
  const source = readFileSync("src/index.js", "utf-8");
  return [...source.matchAll(/path: "([^"]+)"/g)].map(([, path]) => path);
}

function readPagesLocation() {
  const configuration = readFileSync("nginx/nginx.conf", "utf-8");
  const [, pattern] = configuration.match(/location ~\* (\S+) \{/);
  return new RegExp(pattern, "i");
}

const pages = readRoutes().filter((path) => path !== "*");

describe("Test cases for the nginx pages", () => {
  it.each(pages)("%s should be served as a known page", (path) => {
    const url = path.replace(/:\w+/g, "value");

    expect(url).toMatch(readPagesLocation());
    expect(`${url}/`.replace("//", "/")).toMatch(readPagesLocation());
  });

  it.each(["/does-not-exist", "/explore/unknown", "/explorer", "/sitemap.xml"])(
    "%s should not be served as a known page",
    (path) => {
      expect(path).not.toMatch(readPagesLocation());
    },
  );
});
