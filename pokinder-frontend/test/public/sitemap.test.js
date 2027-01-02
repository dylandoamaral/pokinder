import { existsSync, readFileSync } from "node:fs";

import { getIndexing } from "../../src/page/Explore/indexing";

function readSitemapUrls() {
  const sitemap = new DOMParser().parseFromString(
    readFileSync("public/sitemap.xml", "utf-8"),
    "application/xml",
  );
  return [...sitemap.querySelectorAll("url > loc")].map(({ textContent }) => new URL(textContent));
}

describe("Test cases for the sitemap", () => {
  it("robots.txt should point to the sitemap", () => {
    const [, url] = readFileSync("public/robots.txt", "utf-8").match(/^Sitemap: (.+)$/m);

    expect(existsSync(`public${new URL(url).pathname}`)).toBe(true);
  });

  it("Sitemap should list the public pages", () => {
    const paths = new Set(readSitemapUrls().map(({ pathname }) => pathname));

    expect([...paths]).toEqual(["/", "/explore", "/analytics"]);
  });

  it("Explore urls should be canonical and indexed", () => {
    const urls = readSitemapUrls().filter(({ pathname }) => pathname === "/explore");

    for (const url of urls) {
      const { canonical, noindex } = getIndexing(url.searchParams.get("mode"), {}, {});

      expect(url.href).toBe(canonical);
      expect(noindex).toBe(false);
    }
  });
});
